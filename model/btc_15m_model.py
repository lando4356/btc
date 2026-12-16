import ccxt
import pandas as pd
import numpy as np
import lightgbm as lgb
from ta.momentum import RSIIndicator, StochasticOscillator
from ta.volatility import AverageTrueRange, BollingerBands
from ta.trend import EMAIndicator, MACD
from sklearn.metrics import accuracy_score, classification_report, log_loss

# 1. FETCH HISTORICAL 15M BTC DATA
def fetch_btc_15m(limit=5000):
    exchange = ccxt.binanceus({'enableRateLimit': True})
    since = exchange.milliseconds() - (limit * 15 * 60 * 1000)
    all_ohlcv = []
    
    while len(all_ohlcv) < limit:
        ohlcv = exchange.fetch_ohlcv('BTC/USDT', timeframe='15m', since=since, limit=1000)
        if not ohlcv:
            break
        all_ohlcv.extend(ohlcv)
        since = ohlcv[-1][0] + 1
        
    df = pd.DataFrame(all_ohlcv, columns=['timestamp', 'open', 'high', 'low', 'close', 'volume'])
    df['timestamp'] = pd.to_datetime(df['timestamp'], unit='ms')
    df.drop_duplicates(subset='timestamp', inplace=True)
    df.set_index('timestamp', inplace=True)
    return df

# 2. FEATURE ENGINEERING (STATIONARY & LAG-SAFE)
def build_features(df):
    data = df.copy()
    
    # Log returns across multiple lookback horizons
    for lag in [1, 2, 3, 4, 8, 16]:
        data[f'ret_{lag}'] = np.log(data['close'] / data['close'].shift(lag))
        
    # Candle microstructure (wicks and body ratios)
    candle_range = (data['high'] - data['low']).replace(0, np.nan)
    data['body_ratio'] = (data['close'] - data['open']) / candle_range
    data['upper_wick'] = (data['high'] - data[['open', 'close']].max(axis=1)) / candle_range
    data['lower_wick'] = (data[['open', 'close']].min(axis=1) - data['low']) / candle_range
    
    # Momentum & Trend (normalized relative to price)
    data['rsi_14'] = RSIIndicator(close=data['close'], window=14).rsi()
    stoch = StochasticOscillator(high=data['high'], low=data['low'], close=data['close'], window=14)
    data['stoch_k'] = stoch.stoch()
    
    ema_9 = EMAIndicator(close=data['close'], window=9).ema_indicator()
    ema_21 = EMAIndicator(close=data['close'], window=21).ema_indicator()
    data['ema_diff'] = (ema_9 - ema_21) / data['close']
    
    macd = MACD(close=data['close'])
    data['macd_hist_norm'] = macd.macd_diff() / data['close']
    
    # Volatility & Volume Spikes
    atr = AverageTrueRange(high=data['high'], low=data['low'], close=data['close'], window=14).average_true_range()
    data['atr_pct'] = atr / data['close']
    
    bb = BollingerBands(close=data['close'], window=20, window_dev=2)
    data['bb_pband'] = bb.bollinger_pband()
    data['bb_width'] = (bb.bollinger_hband() - bb.bollinger_lband()) / data['close']
    
    data['vol_ratio_20'] = data['volume'] / data['volume'].rolling(20).mean()
    
    # Cyclical time encoding (captures US/EU/Asia session liquidity shifts)
    hour = data.index.hour + data.index.minute / 60.0
    data['hour_sin'] = np.sin(2 * np.pi * hour / 24.0)
    data['hour_cos'] = np.cos(2 * np.pi * hour / 24.0)
    
    # TARGET: 1 if next 15m candle closes higher than current close, else 0
    data['target'] = (data['close'].shift(-1) > data['close']).astype(int)
    
    data.dropna(inplace=True)
    return data

# 3. TRAIN & VALIDATE (CHRONOLOGICAL SPLIT)
def train_and_evaluate(data):
    feature_cols = [c for c in data.columns if c not in ['open', 'high', 'low', 'close', 'volume', 'target']]
    
    # Hold out the last row for live inference; split prior data 80/20 chronologically
    live_row = data.iloc[[-1]][feature_cols]
    historical = data.iloc[:-1]
    
    split_idx = int(len(historical) * 0.80)
    X_train, y_train = historical[feature_cols].iloc[:split_idx], historical['target'].iloc[:split_idx]
    X_test, y_test = historical[feature_cols].iloc[split_idx:], historical['target'].iloc[split_idx:]
    
    model = lgb.LGBMClassifier(
        n_estimators=300,
        learning_rate=0.02,
        num_leaves=15,          # Kept shallow to prevent overfitting noisy 15m bars
        subsample_for_bin=5000,
        colsample_bytree=0.8,
        subsample=0.8,
        random_state=42,
        verbose=-1
    )
    
    model.fit(
        X_train, y_train,
        eval_set=[(X_test, y_test)],
        callbacks=[lgb.early_stopping(stopping_rounds=30, verbose=False)]
    )
    
    # Out-of-sample evaluation
    probs = model.predict_proba(X_test)[:, 1]
    preds = (probs >= 0.50).astype(int)
    
    print(f"Out-of-Sample Accuracy (All Bars): {accuracy_score(y_test, preds):.4f}")
    print(f"Log Loss: {log_loss(y_test, probs):.4f}")
    
    # Confidence filtering: only trade when probability > 55% or < 45%
    high_conf_mask = (probs >= 0.55) | (probs <= 0.45)
    if high_conf_mask.sum() > 0:
        hc_acc = accuracy_score(y_test[high_conf_mask], preds[high_conf_mask])
        print(f"High-Confidence Accuracy ({high_conf_mask.sum()} trades): {hc_acc:.4f}")
        
    # Live prediction for the upcoming 15m candle
    next_up_prob = model.predict_proba(live_row)[0][1]
    direction = "UP" if next_up_prob >= 0.5 else "DOWN"
    print(f"\nNext 15m Prediction: {direction} (P(Up) = {next_up_prob:.2%})")
    return model

if __name__ == "__main__":
    raw_df = fetch_btc_15m(limit=6000) # ~62 days of 15m candles
    dataset = build_features(raw_df)
    trained_model = train_and_evaluate(dataset)
