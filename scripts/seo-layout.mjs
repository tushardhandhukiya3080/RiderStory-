import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import fs from 'node:fs'
const b=await chromium.launch({channel:'chrome'}),base='http://127.0.0.1:3100'
fs.mkdirSync('crm-review',{recursive:true})
try{
const p=await b.newPage()
p.setDefaultTimeout(12000)
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort())
for(const slug of ['self-drive-cars-surat','blogs','surat-airport','car-rental-in-anand-railway-station']){
await p.goto(base+'/'+slug+'/')
await p.locator('h1').waitFor()
for(const width of [390,768,1440]){
await p.setViewportSize({width,height:900});await p.waitForTimeout(200)
assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),slug+width)
if(slug==='self-drive-cars-surat'){
assert.equal(await p.locator('.searchbox select').first().inputValue(),'Surat')
assert.equal(await p.locator('.quote-section select[name=city]').inputValue(),'Surat')
await sharp(await p.screenshot()).resize({width:Math.min(width,720)}).jpeg().toFile('crm-review/city'+width+'.jpg')
}}}
await p.goto(base+'/');await p.locator('article .save-car:enabled').first().waitFor()
await p.locator('button[aria-label=Next]').first().scrollIntoViewIfNeeded()
await p.waitForTimeout(550);if(await p.locator('dialog[open] .close').isVisible())await p.locator('dialog[open] .close').click()
await p.locator('button[aria-label=Next]').first().click()
const alias=await p.request.get(base+'/sitemap_index.xml',{maxRedirects:0});assert.equal(alias.status(),301)
assert.deepEqual(errors,[])
console.log('City, archive, airport, station, widget and sitemap alias PASS')
}finally{await b.close()}
