const loginTab=document.getElementById("login-tab");
const registerTab=document.getElementById("register-tab");
const loginPanel=document.getElementById("login-panel");
const registerPanel=document.getElementById("register-panel");
const notice=document.getElementById("notice");
function selectTab(which){
  const registering=which==="register";
  loginTab.classList.toggle("active",!registering);
  registerTab.classList.toggle("active",registering);
  loginTab.setAttribute("aria-selected",String(!registering));
  registerTab.setAttribute("aria-selected",String(registering));
  loginPanel.classList.toggle("hidden",registering);
  registerPanel.classList.toggle("hidden",!registering);
  notice.textContent="Account service is not connected yet. This page is a preview; no credentials are sent or stored.";
}
loginTab.addEventListener("click",()=>selectTab("login"));
registerTab.addEventListener("click",()=>selectTab("register"));
for(const form of [loginPanel,registerPanel]){
  form.addEventListener("submit",event=>{
    event.preventDefault();
    notice.textContent="Not available yet: the kOS Account API and secure session service have not been deployed. Your credentials were not sent anywhere.";
  });
}
document.getElementById("forgot-button").addEventListener("click",()=>{
  notice.textContent="Password recovery will be available after the kOS Account email-verification service is connected.";
});
