(function(){
  let scheduled=false;
  function fix(){
    scheduled=false;
    document.querySelectorAll('.float-tag span').forEach((el)=>{
      if(/itens raros/i.test(el.textContent)) el.textContent='Itens exclusivos';
      if(/compra segura/i.test(el.textContent)) el.textContent='Pagamento protegido';
    });
    document.querySelectorAll('.product-desc').forEach((el)=>{
      if(/[]/.test(el.textContent)){
        try{el.textContent=decodeURIComponent(escape(el.textContent))}catch{}
      }
    });
    document.querySelectorAll('[data-buy]').forEach((el)=>{el.innerHTML='Ver detalhes <span>?</span>'});
  }
  const observer=new MutationObserver(()=>{
    if(scheduled)return;
    scheduled=true;
    requestAnimationFrame(fix);
  });
  observer.observe(document.body,{subtree:true,childList:true});
  fix();
})();
