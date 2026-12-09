import { MAX_GIOCATORI, TURNI_PREDEFINITI } from '../engine/partita.ts';
import type { TipoGiocatore } from '../engine/tipi.ts';
import { formatta, testi } from '../i18n/testi.ts';
import { leggiImpostazioni, MAX_NOME, MAX_TURNI, VELOCITA, type EsitoImpostazioni } from './impostazioni.ts';

export type ImpostazioniValide = Extract<EsitoImpostazioni, { ok: true }>;

function nomePredefinito(tipo: TipoGiocatore, posto: number): string {
  const modello = tipo === 'bot' ? testi.impostazioni.nomePredefinitoBot : testi.impostazioni.nomePredefinitoUmano;
  return formatta(modello, { n: posto });
}

function semeCasuale(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]!;
}

function crea<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  proprieta: Partial<HTMLElementTagNameMap[K]> = {},
): HTMLElementTagNameMap[K] {
  return Object.assign(document.createElement(tag), proprieta);
}

/**
 * Modulo HTML "Nuova partita". Tutti i testi vengono da i18n e sono inseriti come testo,
 * mai come HTML. Al clic su Avanti chiama `alInizio` con impostazioni già controllate;
 * gli avatar si scelgono dopo, a turno, nella scena SceltaAvatar.
 */
export function creaModulo(alInizio: (impostazioni: ImpostazioniValide) => void): HTMLFormElement {
  const t = testi.impostazioni;
  const modulo = crea('form', { className: 'modulo', noValidate: true });
  modulo.append(crea('h1', { textContent: testi.titolo }), crea('h2', { textContent: t.titolo }));

  const posti: { tipo: HTMLSelectElement; nome: HTMLInputElement }[] = [];
  for (let i = 1; i <= MAX_GIOCATORI; i++) {
    const riga = crea('fieldset', { className: 'posto' });
    riga.append(crea('legend', { textContent: formatta(t.posto, { n: i }) }));

    const tipo = crea('select', { name: `tipo-${i}` });
    tipo.append(
      crea('option', { value: 'umano', textContent: t.umano }),
      crea('option', { value: 'bot', textContent: t.bot }),
    );
    tipo.value = i <= 2 ? 'umano' : 'bot';

    const nome = crea('input', { name: `nome-${i}`, maxLength: MAX_NOME, autocomplete: 'off' });
    nome.setAttribute('aria-label', `${formatta(t.posto, { n: i })} — ${t.nome}`);
    const aggiornaSegnaposto = () => {
      nome.placeholder = nomePredefinito(tipo.value === 'bot' ? 'bot' : 'umano', i);
    };
    tipo.addEventListener('change', aggiornaSegnaposto);
    aggiornaSegnaposto();

    const campi = crea('div', { className: 'campi-posto' });
    campi.append(tipo, nome);
    riga.append(campi);
    modulo.append(riga);
    posti.push({ tipo, nome });
  }

  const turni = crea('input', {
    name: 'turni',
    type: 'number',
    min: '1',
    max: String(MAX_TURNI),
    value: String(TURNI_PREDEFINITI),
  });
  const seme = crea('input', { name: 'seme', inputMode: 'numeric', autocomplete: 'off', maxLength: 10 });
  const etichettaTurni = crea('label', { textContent: t.turni });
  etichettaTurni.append(turni);
  const etichettaSeme = crea('label', { textContent: t.seme });
  etichettaSeme.append(seme);
  const velocita = crea('select', { name: 'velocita' });
  for (const v of VELOCITA) {
    velocita.append(crea('option', { value: v, textContent: t.velocitaOpzioni[v], selected: v === 'normale' }));
  }
  const etichettaVelocita = crea('label', { textContent: t.velocita });
  etichettaVelocita.append(velocita);
  const errore = crea('p', { className: 'errore' });
  errore.setAttribute('role', 'alert');

  modulo.append(
    etichettaTurni,
    etichettaSeme,
    crea('small', { textContent: t.semeAiuto }),
    etichettaVelocita,
    errore,
    crea('button', { type: 'submit', textContent: t.inizia }),
  );

  modulo.addEventListener('submit', (evento) => {
    evento.preventDefault();
    const esito = leggiImpostazioni(
      {
        posti: posti.map((p) => ({ tipo: p.tipo.value, nome: p.nome.value })),
        turni: turni.value,
        seme: seme.value,
        velocita: velocita.value,
      },
      nomePredefinito,
      semeCasuale,
    );
    if (!esito.ok) {
      errore.textContent = t.errori[esito.errore];
      return;
    }
    errore.textContent = '';
    alInizio(esito);
  });

  return modulo;
}
