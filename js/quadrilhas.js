/* Página das quadrilhas: a parede de nomes. */
import{$,fontes}from'./letras.js';
import{dados,parede}from'./vitrine.js';

async function inicio() {
  const qs = await dados();
  await fontes();
  parede($('#parede'), qs, { cidade: $('#cidade'), az: $('#az'), conta: $('#conta') });
}

inicio();
