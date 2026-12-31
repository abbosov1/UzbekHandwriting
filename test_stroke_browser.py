"""Native Chromium pixel/OCR provenance, scripted callback only, no OCR models/data."""
import argparse
import hashlib
from pathlib import Path
import subprocess
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parent
BASE="c1b3816b8513fd5be87cf8194f2e92f893d9cd68"
ORIGIN="http://fixture.local/"
FILES=("index.html","app.js","tools.js","quality.mjs","decode-line.mjs","assist.js","common.css","finish.css")
STUB="""export async function ocr(canvas,lang,log){
 window.snapshot=canvas.toDataURL();window.calls=(window.calls||0)+1;
 const value=window.fixtureOCR ?? ('OCR snapshot '+window.calls);
 return new Promise(resolve=>window.finish=()=>resolve(value));
}"""

def run(browser, app, baseline):
    context=browser.new_context(viewport={"width":1280,"height":900},has_touch=True)
    page=context.new_page()
    errors=[]
    page.on("pageerror",lambda exc:errors.append(str(exc)))
    files={n:(ROOT/"webapp"/n).read_bytes() for n in FILES}
    files["app.js"]=app
    files["ocr.js"]=STUB
    files["tesseract.min.js"]=""
    def route(r):
        n=r.request.url.removeprefix(ORIGIN)
        if n in files:
            mime="text/html" if n.endswith(".html") else "text/css" if n.endswith(".css") else "text/javascript"
            r.fulfill(body=files[n],content_type=mime)
        else:r.abort()
    page.route("**/*",route)
    loc=page.locator
    def fresh():
        page.goto(ORIGIN+"index.html")
        loc("#mode").select_option("uzb")
        loc("#clear").click()
        loc("#paper").scroll_into_view_if_needed()
        box=loc("#paper").bounding_box()
        return int(box["x"]+30),int(box["y"]+20)
    def snap():
        return page.evaluate("document.querySelector('#paper').toDataURL()")
    def hash_canvas():
        return hashlib.sha256(snap().encode()).hexdigest()[:16]
    def press_read():
        loc("#read").focus()
        page.keyboard.press("Enter")
    def finish():
        page.wait_for_function("!!window.finish")
        page.evaluate("window.finish()")
        page.wait_for_function("!document.querySelector('#read').disabled")
    def audit(reference="OCR snapshot 1"):
        loc("#quality").evaluate("(e)=>e.open=true")
        loc("#gold").fill(reference);loc("#qualityRun").click()
        return loc("#qualityScore").text_content()
    def data():
        return loc("#result").input_value()
    # Trusted mouse + keyboard. OCR callback records the exact canvas pixels
    # at invocation, then returns later. The old image changes while the pen
    # is still down without incrementing revision.
    x,y=fresh()
    page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+30,y+10)
    first=hash_canvas()
    press_read()
    if baseline:
        page.wait_for_function("!!window.finish")
        assert page.evaluate("window.snapshot") == snap()
    else:
        page.wait_for_function("!document.querySelector('#read').disabled")
        assert page.evaluate("window.calls||0")==0
        assert "tugating" in loc("#msg").text_content()
    page.mouse.move(x+100,y+30);page.mouse.up()
    second=hash_canvas()
    assert first!=second
    if baseline:
        assert page.evaluate("window.snapshot")!=snap()
        finish()
        assert data()=="OCR snapshot 1"
        score=audit()
        assert "CER · 0.00%" in score,score
    else:
        assert data()==""
        assert "Avval" in audit()
        press_read();finish()
        assert page.evaluate("window.snapshot")==snap()
        assert data()=="OCR snapshot 1"
        score=audit();assert "CER · 0.00%" in score
    print("STROKE_PIXEL_PROVENANCE",baseline,first,second,data(),score,flush=True)
    # Normal released single-pointer drawing and editable output audit unchanged.
    x,y=fresh()
    page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+70,y+15);page.mouse.up()
    press_read();finish()
    assert page.evaluate("window.snapshot")==snap() and data()=="OCR snapshot 1"
    loc("#result").fill("edited")
    assert "CER · 0.00%" in audit()
    if not baseline:
        # Native DOM controls and real audit handler, scripted OCR text only.
        fresh()
        page.evaluate("window.fixtureOCR='4,5'")
        press_read();finish()
        assert data()=="4,5"
        loc("#result").fill("−4,5%")
        normalized=audit("−4,5%")
        assert "Normalizatsiyalangan CER · 0.00%" in normalized
        assert "minus, foiz yoki vaqt ajratgichi" in normalized
        loc("#normalize").uncheck()
        assert loc("#qualityScore").text_content()==""
        loc("#qualityRun").click()
        strict=loc("#qualityScore").text_content()
        assert "Qat’iy CER · 40.00% · 2 ta tahrir / 5 ta belgi" in strict
        assert "kafolatlamaydi" not in strict
        loc("#qualityClear").click()
        assert loc("#qualityScore").text_content()==""
        loc("#qualityRun").click()
        assert "To‘g‘ri matn kerak" in loc("#qualityScore").text_content()
        loc("#mode").select_option("rus")
        assert loc("#qualityScore").text_content()==""
        assert "Avval" in audit("−4,5%")
        print("CER_MODE_NATIVE",normalized,strict,flush=True)
    # A new genuine stroke must invalidate old in-flight OCR after release.
    x,y=fresh();press_read();page.wait_for_function("!!window.finish")
    page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+80,y+15);page.mouse.up()
    finish();assert data()=="" and "Avval" in audit()
    # Real CDP multipointer events (not dispatchEvent) on actual canvas.
    x,y=fresh()
    cdp=context.new_cdp_session(page)
    def touch(kind,pts):
        cdp.send("Input.dispatchTouchEvent",{"type":kind,"touchPoints":[{"x":a,"y":b,"id":i} for i,a,b in pts]})
        page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
    page.evaluate("()=>{window.pointerIds=[];document.querySelector('#paper').addEventListener('pointerdown',e=>window.pointerIds.push({id:e.pointerId,primary:e.isPrimary}))}")
    touch("touchStart",[(1,x,y)])
    touch("touchMove",[(1,x+30,y+10)])
    one=hash_canvas()
    touch("touchStart",[(1,x+30,y+10),(2,x+70,y+25)])
    touch("touchMove",[(1,x+30,y+10),(2,x+120,y+35)])
    two=hash_canvas()
    if baseline:assert one!=two,(one,two)
    else:assert one==two,(one,two)
    ids=page.evaluate("window.pointerIds")
    assert len(ids)==2 and ids[0]["primary"] and not ids[1]["primary"],ids
    # CDP touchEnd ends all contacts on this Chromium. Script only the
    # secondary pointerup using its actual observed ID; next primary move
    # and full native touchEnd still use the real CDP path.
    page.evaluate("(id)=>document.querySelector('#paper').dispatchEvent(new PointerEvent('pointerup',{pointerId:id,pointerType:'touch',isPrimary:false,bubbles:true}))",ids[1]["id"])
    before=hash_canvas()
    touch("touchMove",[(1,x+90,y+20),(2,x+120,y+35)])
    after=hash_canvas()
    if baseline:assert before==after,(before,after)
    else:assert before!=after,(before,after)
    touch("touchEnd",[])
    press_read();finish();assert page.evaluate("window.snapshot")==snap()
    print("MULTIPOINTER_NATIVE_MOVE_AND_SCRIPTED_SECONDARY_UP",baseline,ids,one,two,before,after,flush=True)
    # A cancellation ends the active stroke and recognition can start normally.
    x,y=fresh();touch("touchStart",[(1,x,y)]);touch("touchMove",[(1,x+25,y+10)]);touch("touchCancel",[])
    press_read();finish();assert page.evaluate("window.snapshot")==snap()
    # Clear/undo and real image selection during an active pointer end old stroke.
    # The baseline behavior is documented by pixel hash, candidate must stop it.
    for op in ("clear","undo","upload"):
        x,y=fresh()
        page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+30,y+10)
        if op=="upload":
            # Synthetic PNG generated in browser; no external image/data.
            img=page.evaluate("()=>{const c=document.createElement('canvas');c.width=1080;c.height=224;const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.fillStyle='black';g.fillRect(5,5,15,15);return c.toDataURL().split(',')[1]}")
            import base64
            loc("#file").set_input_files({"name":"synthetic.png","mimeType":"image/png","buffer":base64.b64decode(img)})
            page.wait_for_function("document.querySelector('#paper').width===1080 && !document.querySelector('#msg').textContent")
        else:
            loc("#"+op).focus();page.keyboard.press("Enter")
        prev=hash_canvas()
        page.mouse.move(x+80,y+25);page.mouse.move(x+100,y+30);page.mouse.up()
        now=hash_canvas()
        if not baseline:assert prev==now,(op,prev,now)
        print("REPLACEMENT",baseline,op,prev,now,flush=True)
        press_read();finish();assert page.evaluate("window.snapshot")==snap()
    assert not errors,errors
    context.close()

if __name__=="__main__":
    ap=argparse.ArgumentParser()
    ap.add_argument("--baseline-only",action="store_true")
    args=ap.parse_args()
    old=subprocess.check_output(["git","show",BASE+":webapp/app.js"],cwd=ROOT)
    assert hashlib.sha1(b"blob "+str(len(old)).encode()+bytes([0])+old).hexdigest()=="bef68a50ea5d1ba696eef543a6019a8079b23a7c"
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True,args=["--no-sandbox"])
        run(browser,old,True)
        if not args.baseline_only:run(browser,(ROOT/"webapp/app.js").read_bytes(),False)
        browser.close()
    print("Native pointer and pixel snapshot provenance; callback boundary only, not OCR inference.",flush=True)
