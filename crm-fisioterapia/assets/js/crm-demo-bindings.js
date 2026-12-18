(function(global){
  'use strict';
  global.crmStore.whatsapp=global.crmDemoApi.whatsapp;
  document.addEventListener('click',function(event){
    if(!event.target.closest('[data-demo-reset]'))return;
    global.crmConversas.showDialog('Reiniciar demonstração','<p>Restaurar os 36 leads e as 12 conversas fictícias? As alterações feitas nesta aba serão descartadas.</p>',async function(){global.crmDemoApi.reiniciar();},'Reiniciar');
  });
})(window);
