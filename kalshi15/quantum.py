"""A simulated quantum computer that reads the BTC chart.

It keeps track of all 2^n amplitudes of an n-qubit register, exactly, using ordinary arithmetic. That gives the same
answer a perfect quantum computer would give on average, with no quantum speed-up. circuit_for_qiskit() writes out the
same circuit for IBM's software, which is how the simulator is checked.

The circuit has a mirror symmetry built in. Every qubit starts exactly balanced between up and down. Then each layer does:

    RY(tilt * signal)          a price signal (momentum, distance to target...) tips the qubit up or down
    RZZ(bond + bend * state)   neighbours around a ring are entangled, by an amount that depends on the market's state
    RX(mix + turn * state)     each qubit is stirred, again depending on the state (time left, how jumpy BTC is...)

Signals change sign when the chart is flipped upside down; states do not. All three gates respect that flip, so the
average reading <Z> of every qubit flips sign exactly when the chart does, and the pair readings <ZZ> stay the same.
The circuit cannot be biased towards LONG or SHORT.
"""
from __future__ import annotations

import numpy as np

PARTS = ("tilt", "bond", "bend", "mix", "turn")


class Circuit:
    def __init__(self, signal, state, tilt, bond, bend, mix, turn):
        """All arrays are (layers, qubits). signal and state say which input each gate reads."""
        self.signal, self.state = np.asarray(signal, int), np.asarray(state, int)
        self.tilt, self.bond, self.bend, self.mix, self.turn = (np.asarray(a, np.float32) for a in (tilt, bond, bend, mix, turn))
        self.layers, self.n = self.tilt.shape
        assert self.n >= 3
        bits = (np.arange(2 ** self.n)[:, None] >> np.arange(self.n)[::-1]) & 1
        self.z = (1 - 2 * bits).astype(np.float32)          # (2^n, n): +1 where that qubit is up, -1 where it is down
        self.ring = self.z * np.roll(self.z, -1, axis=1)    # neighbour products; the last qubit is joined to the first
        a, b = np.triu_indices(self.n, 1)
        self.pairs = list(zip(a.tolist(), b.tolist()))
        self.zz = self.z[:, a] * self.z[:, b]

    def amplitudes(self, signals, states) -> np.ndarray:
        """Final quantum state for each row, shaped (rows, 2^n)."""
        x, e = np.atleast_2d(np.asarray(signals, np.float32)), np.atleast_2d(np.asarray(states, np.float32))
        s = np.full((len(x), 2 ** self.n), 2 ** (-self.n / 2), np.complex64)
        for k in range(self.layers):
            half = x[:, self.signal[k]] * self.tilt[k] / 2
            s = self._turn(s, np.cos(half), np.sin(half), real=True)
            seen = e[:, self.state[k]]
            phase = -0.5 * ((self.bond[k] + self.bend[k] * seen) @ self.ring.T)
            s = s * (np.cos(phase) + 1j * np.sin(phase))
            half = (self.mix[k] + self.turn[k] * seen) / 2
            s = self._turn(s, np.cos(half), np.sin(half), real=False)
        return s

    def _turn(self, s, c, d, real):
        """RY on every qubit (real=True) or RX on every qubit. Four qubits at a time, because one 16 x 16 matrix is much
        quicker than four separate gates and gives the same answer."""
        rows = len(s)
        for first in range(0, self.n, 4):
            m = None
            for q in range(first, min(first + 4, self.n)):
                g = np.empty((rows, 2, 2), np.float32 if real else np.complex64)
                g[:, 0, 0] = g[:, 1, 1] = c[:, q]
                g[:, 0, 1], g[:, 1, 0] = (-d[:, q], d[:, q]) if real else (-1j * d[:, q], -1j * d[:, q])
                m = g if m is None else (m[:, :, None, :, None] * g[:, None, :, None, :]).reshape(rows, 2 * m.shape[1], -1)
            v = s.reshape(rows, m.shape[1], -1)
            v = m @ v.real + 1j * (m @ v.imag) if real else m @ v
            s = v.transpose(0, 2, 1).reshape(rows, -1)      # these qubits go to the back; after the last four the order is restored
        return s

    def read(self, signals, states, batch: int = 64):
        """Average readings: <Z> of each qubit (rows, n) and <ZZ> of each pair (rows, n(n-1)/2)."""
        signals, states = np.atleast_2d(signals), np.atleast_2d(states)
        one, two = [], []
        for a in range(0, len(signals), batch):
            s = self.amplitudes(signals[a:a + batch], states[a:a + batch])
            p = s.real ** 2 + s.imag ** 2
            one.append(p @ self.z)
            two.append(p @ self.zz)
        return np.concatenate(one), np.concatenate(two)

    @classmethod
    def random(cls, qubits, layers, signals, states, strength=0.6, seed=0):
        """Random wiring and settings: a starting point for training, or a fixed "quantum reservoir"."""
        r = np.random.default_rng(seed)
        deal = lambda m: np.array([np.concatenate([r.permutation(m) for _ in range(-(-qubits // m))])[:qubits] for _ in range(layers)])
        shape = (layers, qubits)
        return cls(deal(signals), deal(states), strength * r.uniform(.5, 1.5, shape) * r.choice([-1, 1], shape),
                   r.uniform(-1, 1, shape) * np.pi / 2, strength * r.uniform(-1, 1, shape),
                   r.uniform(-1, 1, shape) * np.pi / 2, strength * r.uniform(-1, 1, shape))

    def to_dict(self):
        return {k: getattr(self, k).tolist() for k in ("signal", "state", *PARTS)}

    @classmethod
    def from_dict(cls, d):
        return cls(*(d[k] for k in ("signal", "state", *PARTS)))


def circuit_for_qiskit(c: Circuit, signals, states):
    """The same circuit as a Qiskit object, for checking against IBM's simulator or running on a real machine."""
    from qiskit import QuantumCircuit
    qc = QuantumCircuit(c.n)
    qc.h(range(c.n))
    for k in range(c.layers):
        for q in range(c.n):
            qc.ry(float(signals[c.signal[k, q]] * c.tilt[k, q]), q)
        for q in range(c.n):
            qc.rzz(float(c.bond[k, q] + c.bend[k, q] * states[c.state[k, q]]), q, (q + 1) % c.n)
        for q in range(c.n):
            qc.rx(float(c.mix[k, q] + c.turn[k, q] * states[c.state[k, q]]), q)
    return qc
