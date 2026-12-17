(() => {
  const panel=document.querySelector("#producer-intake"), form=document.querySelector("#producer-form");
  const fields=document.querySelector("#producer-fields"), send=document.querySelector("#producer-send"), msg=document.querySelector("#producer-message");
  const receiptButton=document.querySelector("#producer-receipt"), beat=form.elements.beat;
  let config, widget, captcha="", receipt=null, sending=false;
  const ready=()=>Array.from(form.querySelectorAll('input[type="checkbox"]')).every(x=>x.checked) &&
    form.elements.signature.value.trim() !== "" && form.elements.signature.value.trim().normalize("NFKC")===form.elements.legalName.value.trim().normalize("NFKC");
  const update=()=>{beat.disabled=!ready() || sending; send.disabled=!ready() || !captcha || !beat.files.length || sending;};
  const resetCaptcha=()=>{captcha="";if(window.turnstile && widget!==undefined) window.turnstile.reset(widget);update();};
  form.addEventListener("input",update);form.addEventListener("change",update);
  const start=async()=>{
    try {
      const response=await fetch("/api/producer-submissions",{cache:"no-store",credentials:"same-origin"});
      if(!response.ok) return;
      config=await response.json();
      if(!config.open || !config.terms || !config.privacy || !config.termsHash || !config.siteKey) return;
      document.querySelector("#producer-terms").textContent=config.terms;
      document.querySelector("#producer-privacy").textContent=config.privacy;
      document.querySelector("#producer-version").textContent="Agreement version: "+config.version;
      for(const name of ["termsHash","privacyHash","version"]) form.elements[name].value=config[name];
      const script=document.createElement("script");
      script.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async=true;
      script.onload=()=>{
        window.turnstile.ready(()=>{
          widget=window.turnstile.render("#producer-captcha",{sitekey:config.siteKey,action:"producer_submit",
            callback:token=>{captcha=token;update();},
            "expired-callback":()=>{captcha="";update();},
            "error-callback":()=>{captcha="";update();msg.textContent="Verification unavailable. Please try again later.";}});
          fields.disabled=false;panel.hidden=false;
          document.body.classList.add("producer-open");
          const status=document.querySelector(".producer-date");
          status.querySelector(".producer-lock").textContent="Submissions open";
          status.querySelector("h2").textContent="Now accepting beats";
          status.querySelector("p").textContent="Review the agreement and submit your instrumental below.";
          const back=document.querySelector(".producer-back span");if(back)back.textContent="Your submission is reviewed privately.";
          document.querySelector("#producer-process-heading").nextElementSibling.textContent="Submit an original instrumental for consideration and review the licensing agreement before sending it.";
          update();
        });
      };
      document.head.appendChild(script);
    } catch {/* fail closed */}
  };
  form.addEventListener("submit",async e=>{
    e.preventDefault();if(sending || !config?.open || !ready() || !captcha || !form.reportValidity()) return;
    if(beat.files[0]?.size>config.maxAudio){msg.textContent="Your audio exceeds 20 MB.";return;}
    const data=new FormData(form);data.set("captcha",captcha);
    sending=true;fields.disabled=true;send.disabled=true;msg.textContent="Saving your beat and authorisation…";
    try{
      const res=await fetch("/api/producer-submissions",{method:"POST",body:data,credentials:"same-origin"});
      const body=await res.json();
      if(!res.ok || !body.receipt) throw new Error(body.error || "Submission failed.");
      receipt=body.receipt;form.hidden=true;receiptButton.hidden=false;
      msg.textContent="Submission received. Your reference is "+receipt.id+". Save your receipt. This is not confirmation of selection.";
    }catch(error){msg.textContent=error.message||"Unable to submit. Please try again.";}
    finally{sending=false;fields.disabled=false;resetCaptcha();}
  });
  receiptButton.addEventListener("click",()=>{
    if(!receipt)return;const url=URL.createObjectURL(new Blob([JSON.stringify(receipt,null,2)],{type:"application/json"}));
    const a=document.createElement("a");a.href=url;a.download="nextgen-authorisation-"+receipt.id+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  start();
})();
