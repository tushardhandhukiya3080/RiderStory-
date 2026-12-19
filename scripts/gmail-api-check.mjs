import {parseEnv} from "node:util"
import fs from "node:fs"
import {scope} from "../app/server/google-mail.mjs"
const env=parseEnv(fs.readFileSync(".env.local","utf8"))
const owner = env.ADMIN_EMAIL;
if (!owner || owner !== env.GMAIL_SENDER_EMAIL) throw Error("Configure matching admin and sender addresses");
if(!env.GOOGLE_REFRESH_TOKEN||env.GMAIL_SENDER_EMAIL!==owner){console.log("Awaiting sender consent");process.exitCode=1}
else{
for(let i=1;i<=2;i++){
try{
const response=await fetch("https://oauth2.googleapis.com/token",{method:"POST",redirect:"error",signal:AbortSignal.timeout(10000),body:new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,refresh_token:env.GOOGLE_REFRESH_TOKEN,grant_type:"refresh_token"})})
const data=await response.json()
if(!response.ok||data.scope!==scope||!data.access_token)throw Error()
console.log("Verified send-only refresh",i)
}catch{console.error("Refresh failed or unexpected scopes. Reauthorize the sender.");process.exitCode=1;break}
}
}
