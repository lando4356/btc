"""Optional browser integration test (requires playwright and Chromium).
Synthetic observations exist only in this test, never in dashboard.py.
"""
import asyncio,time,os
from playwright.async_api import async_playwright
from test_dashboard import fixture
from dashboard import Dashboard

async def run():
    now=int(time.time());e=fixture(now);d=Dashboard();view=e.view(now);view["edge"]=dict(market=None,decision="LONG",calls=[[5,.78,now]],scores=[],status="Test");d.publish(view)
    server=await d.start("127.0.0.1",0)
    try:
        async with async_playwright() as p:
            launch={"headless":True,"args":["--no-sandbox"]}
            if os.environ.get("CHROMIUM_PATH"):launch["executable_path"]=os.environ["CHROMIUM_PATH"]
            browser=await p.chromium.launch(**launch)
            for width,height,touch in [(1440,900,False),(390,844,True)]:
                page=await browser.new_page(viewport={"width":width,"height":height},is_mobile=touch,has_touch=touch,device_scale_factor=2 if touch else 1)
                errors=[];page.on("pageerror",lambda exc:errors.append(str(exc)))
                page.on("console",lambda msg:errors.append(msg.text) if msg.type=="error" else None)
                await page.goto(d.url(),wait_until="networkidle")
                await page.locator("#call").filter(has_text="LONG").wait_for(timeout=5000)
                assert await page.locator("#chart canvas").count()>0
                assert await page.locator("#master").inner_text()!="—"
                for sec in [1,15,60,300,5]:
                    await page.locator(f"button[data-sec='{sec}']").click()
                    await page.wait_for_timeout(75)
                for i in range(1,4):
                    for venue in ["COINBASE","BITSTAMP","KRAKEN_SPOT"]:e.feed.record(venue,100060+i,1,1,now=now+i)
                    d.publish(dict(e.view(now+i),edge=view["edge"]));await page.wait_for_timeout(100)
                assert await page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
                await page.locator("#follow").click()
                await page.wait_for_timeout(100)
                assert not errors,errors
                if os.environ.get("SAVE_TEST_SCREENSHOTS"):await page.screenshot(path=f"/tmp/multibot-{width}.png",full_page=True)
                await page.close()
            await browser.close()
        print("Desktop and 390px mobile Chromium rendering / live-update checks PASSED.")
    finally:server.close();await server.wait_closed()
if __name__=="__main__":asyncio.run(run())
