(function(){
  function fix(){
    document.querySelectorAll('.float-tag span').forEach((el)=>{
      if(/itens raros/i.test(el.textContent)) el.textContent='Itens exclusivos';
      if(/compra segura/i.test(el.textContent)) el.textContent='Pagamento protegido';
    });
    document.querySelectorAll('.product-desc').forEach((el)=>{
      if(/[ÃÂ]/.test(el.textContent)){
        try{el.textContent=decodeURIComponent(escape(el.textContent))}catch{}
      }
    });
    document.querySelectorAll('[data-buy]').forEach((el)=>{el.innerHTML='Ver detalhes <span>↗</span>'});
  }
  new MutationObserver(fix).observe(document.body,{subtree:true,childList:true});
  fix();
})();
