(() => {
  const $=id=>document.getElementById(id);
  let key="", cursor=null, selected=null;
  const notice=value=>$("status").textContent=value;
  const request=async(query="",opts={})=>{
    const response=await fetch("/api/producer-admin"+query,{...opts,cache:"no-store",headers:{Authorization:"Bearer "+key,...opts.headers}});
    if(!response.ok){let msg="Request failed";try{msg=(await response.json()).error||msg;}catch{}throw new Error(msg);}
    return response;
  };
  const clear=()=>{key="";cursor=null;selected=null;$("key").value="";$("record").textContent="";$("entries").replaceChildren();$("workspace").hidden=true;$("details").hidden=true;$("login").hidden=false;};
  const list=async(append=false)=>{
    const q=append&&cursor?"?cursor="+encodeURIComponent(cursor):"";
    const result=await (await request(q)).json();
    if(!append)$("entries").replaceChildren();
    for(const entry of result.entries){
      const btn=document.createElement("button");btn.className="entry secondary";
      btn.textContent=entry.title+" · "+entry.producerName+" · "+(entry.review?.status||"pending review")+" · "+entry.acceptedAt.slice(0,10);
      btn.addEventListener("click",()=>show(entry.id).catch(err=>notice(err.message)));$("entries").appendChild(btn);
    }
    if(!append&&!result.entries.length)$("entries").textContent="No submissions.";
    cursor=result.cursor;$("more").hidden=!cursor;
  };
  const show=async id=>{
    selected=await (await request("?id="+encodeURIComponent(id))).json();
    $("detail-title").textContent=selected.record.title;
    $("record").textContent=JSON.stringify(selected.record,null,2);
    $("disposition").textContent=selected.review?JSON.stringify(selected.review):"Awaiting review";
    $("review-form").reset();$("review-form").hidden=!!selected.review;$("details").hidden=false;
  };
  const save=(blob,filename)=>{const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  $("login-form").addEventListener("submit",async e=>{e.preventDefault();key=$("key").value;$("key").value="";
    try{await list();$("login").hidden=true;$("workspace").hidden=false;notice("Review queue opened.");}catch(err){clear();notice(err.message);}
  });
  $("logout").addEventListener("click",()=>{clear();notice("Signed out.");});
  $("refresh").addEventListener("click",()=>list().catch(err=>notice(err.message)));
  $("more").addEventListener("click",()=>list(true).catch(err=>notice(err.message)));
  $("download").addEventListener("click",async()=>{if(!selected)return;try{const r=selected.record;
    const response=await request("?id="+r.id+"&action=audio");
    save(await response.blob(),r.id+"."+r.audio.format);
  }catch(err){notice(err.message);}});
  $("evidence").addEventListener("click",()=>{if(selected)save(new Blob([JSON.stringify(selected,null,2)],{type:"application/json"}),selected.record.id+"-licence.json");});
  $("review-form").addEventListener("submit",async e=>{e.preventDefault();if(!selected)return;
    const status=$("decision").value,song=$("song").value,rightsVerified=$("verified").checked,id=selected.record.id;
    if(!status || (status==="approved" && (!song.trim() || !rightsVerified))){notice("Complete the decision and required rights checks.");return;}
    if(!confirm("Record this final decision? It cannot be overwritten. Additional songs require new permission."))return;
    try{await request("?id="+id+"&action=review",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({status,song,rightsVerified})});
      await show(id);await list();notice("Final decision saved.");
    }catch(err){notice(err.message);}
  });
})();
