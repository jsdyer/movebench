"""Exercise the actual application at a project subpath in Chromium (CI)."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os,shutil,tempfile,threading
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class QuietHandler(SimpleHTTPRequestHandler):
 def log_message(self,*args): pass

def main():
 screenshots=ROOT/'browser-checks';screenshots.mkdir(exist_ok=True)
 with tempfile.TemporaryDirectory() as temporary:
  shutil.copytree(ROOT/'dist',Path(temporary)/'example-tool')
  server=ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=temporary))
  threading.Thread(target=server.serve_forever,daemon=True).start()
  try:
   with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'));page=browser.new_page(viewport={'width':1280,'height':1000})
    errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
    page.route('**/assets/tool-metrics.js',lambda route:route.fulfill(status=200,body=''))
    page.goto(f'http://127.0.0.1:{server.server_port}/example-tool/')
    page.locator('#current-pay').wait_for();page.locator('#example').click()
    assert 'Illustrative' in page.locator('#example-note').inner_text()
    assert 'Comparison ready' in page.locator('#status').inner_text()
    assert '$70,000' in page.locator('#breakdown').inner_text()
    amounts=page.locator('input[type=number]').evaluate_all('(nodes)=>Object.fromEntries(nodes.map(n=>[n.id,n.value]))')
    page.select_option('#place-pair','halifax-vancouver');page.click('#apply-pair')
    assert page.locator('#current-place').input_value()=='Halifax, NS'
    assert page.locator('#current-region').input_value()=='Nova Scotia'
    assert page.locator('#proposed-region').input_value()=='British Columbia'
    assert page.locator('input[type=number]').evaluate_all('(nodes)=>Object.fromEntries(nodes.map(n=>[n.id,n.value]))')==amounts
    assert page.locator('#research-links a').count()==5
    assert 'no BC pump-price coverage' in page.locator('#research-links').inner_text()
    for link in page.locator('#research-links a').all():
     assert link.get_attribute('href').startswith('https://coolcode.ca/')
     assert '?' not in link.get_attribute('href')
     assert link.get_attribute('rel')=='noopener noreferrer'
    page.locator('#research-check-0').check()
    assert page.locator('#research-check-0').is_checked()
    page.locator('#current-place').fill('<img src=x onerror=alert(1)>')
    assert page.locator('#current-label').inner_text()=='<img src=x onerror=alert(1)>'
    assert page.locator('img').count()==0
    page.locator('#save').click();page.locator('#reset').click()
    assert page.locator('#current-pay').input_value()==''
    page.locator('#load').click();assert float(page.locator('#current-pay').input_value())==80000
    page.locator('#proposed-period').select_option('hourly')
    page.locator('#proposed-hours').fill('0');assert 'positive' in page.locator('#status').inner_text()
    page.locator('#proposed-period').select_option('annual');page.locator('#proposed-hours').fill('40')
    with page.expect_download() as download:page.locator('#csv').click()
    assert download.value.suggested_filename=='movebench-comparison.csv'
    page.locator('#forget').click();assert 'deleted' in page.locator('#save-status').inner_text()
    page.locator('#example').click()
    page.screenshot(path=str(screenshots/'desktop.png'),full_page=True)
    page.set_viewport_size({'width':390,'height':844})
    assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    page.screenshot(path=str(screenshots/'mobile.png'),full_page=True)
    page.get_by_role('link',name='Compare passenger car registration renewal fees').click()
    assert page.url.endswith('/vehicle-fees.html')
    rows=page.locator('#fees tbody tr')
    places=rows.evaluate_all("rows => rows.map(row => row.dataset.place)")
    assert len(places)==len(set(places))
    assert {place.split(' · ')[0] for place in places} == {
     'Alberta','British Columbia','Manitoba','New Brunswick','Newfoundland and Labrador',
     'Northwest Territories','Nova Scotia','Nunavut','Ontario','Prince Edward Island',
     'Quebec','Saskatchewan','Yukon'
    }
    for row in rows.all():
     cents=int(row.get_attribute('data-cents'))
     months=int(row.get_attribute('data-months'))
     assert row.locator('a').first.get_attribute('href').startswith('https://')
     assert row.locator('td').nth(0).inner_text().endswith(f'${cents/100:.2f}')
     assert row.locator('td').nth(1).inner_text()==f'{months} months'
     assert row.locator('td').nth(2).inner_text().endswith(f'${cents/(100*months):.2f}')
    assert '$176.90 for 24 months ($88.45/year' in page.locator('#fee-difference').inner_text()
    assert '$7.37 more' in page.locator('#fee-difference').inner_text()
    page.locator('#fee-from').select_option('New Brunswick')
    page.locator('#fee-to').select_option('Ontario')
    assert '$8.17 less' in page.locator('#fee-difference').inner_text()
    page.set_viewport_size({'width':320,'height':740})
    for a,b,expected in [
     ('Nunavut · highway access','Nunavut · no highway access',['$1.50 less']),
     ('Newfoundland and Labrador · standard','Newfoundland and Labrador · online',['$0.83 less']),
     ('British Columbia','Quebec',['$145.45 for 12 months','$217.41','$7.70 more']),
     ('Alberta','Yukon',['from $102.00','Using the starting price','$5.00 less']),
     ('Manitoba','Saskatchewan',['$4.25 less','Plate insurance is extra']),
    ]:
     page.locator('#fee-from').select_option(a)
     page.locator('#fee-to').select_option(b)
     result=page.locator('#fee-difference').inner_text()
     assert all(fragment in result for fragment in expected),result
    page.locator('.fee-shortcuts a[href="#fee-nl"]').click()
    assert page.locator('#local-answer button').count()==2
    assert '$80.00' in page.locator('#local-answer').inner_text()
    page.reload()
    page.locator('#local-answer button').first.click()
    assert page.locator('#fee-from').input_value()=='Newfoundland and Labrador · online'
    page.locator('#fee-from').select_option('Manitoba')
    chart=page.locator('#fee-ranking button')
    assert chart.count()==len(places)
    assert chart.first.get_attribute('value')=='Ontario'
    page.locator('#fee-ranking button[value="Nova Scotia"]').click()
    assert '$30.55 less per year' in page.locator('#fee-difference').inner_text()
    page.locator('#swap-fees').click()
    link=page.locator('#fee-link').get_attribute('href')
    page.goto(link)
    assert page.locator('#fee-from').input_value()=='Nova Scotia'
    assert page.locator('#fee-to').input_value()=='Manitoba'
    assert '$30.55 more per year' in page.locator('#fee-difference').inner_text()
    assert page.locator('#fees').evaluate('table => table.scrollWidth <= table.parentElement.clientWidth')
    assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    page.get_by_role('link',name='Use these monthly amounts in your moving worksheet').click()
    assert page.locator('#scenarios').count() == 1
    assert not errors,errors
    browser.close()
   print('Browser flow, safe rendering, storage and mobile layout passed')
  finally:server.shutdown()
if __name__=='__main__':main()
