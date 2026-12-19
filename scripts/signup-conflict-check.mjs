import {chromium} from "playwright-core";
import assert from "node:assert/strict";
const browser=await chromium.launch({channel:"chrome"});
try {
for(const next of ["login","changeMobile"]) {
 const p=await browser.newPage({viewport:{width:1440,height:960}});
 p.setDefaultTimeout(9000);
 await p.route("**/api/crm/",route=>{
 const action=route.request().postDataJSON()?.action;
 if(action==="code")return route.fulfill({json:{challenge:"a".repeat(64)}});
 if(action==="verify")return route.fulfill({json:{next}});
 return route.continue();
 });
 await p.goto("http://localhost:3120/",{waitUntil:"domcontentloaded"});
 await p.locator("article .save-car:enabled").first().waitFor();
 await p.locator(".account-actions button:visible").first().click();
 await p.locator(".switch button").nth(1).click();
 await p.getByRole("button",{name:/Email OTP/}).click();
 const form=p.locator("dialog .auth-form");
 for(const [name,value] of Object.entries({name:"Test Rider",number:"9876543210",email:"test@example.test"}))
 await form.locator('[name='+name+']').fill(value);
 await form.locator("[name=terms]").check();
 await form.getByRole("button",{name:"Send OTP"}).click();
 await form.locator(".digits").fill("123456");
 await form.getByRole("button",{name:/Verify & Continue/}).click();
 await form.getByText(next==="login"?/already have an account. Select/:/already in use/).waitFor();
 assert.equal(await form.locator("[name=email]").inputValue(),"test@example.test");
 assert.equal(await form.locator("[name=number]").count(),next==="login"?0:1);
 console.log("PASS simulated signup conflict",next);
 await p.close();
}
}finally{await browser.close()}
