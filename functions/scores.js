import {clubBadge, competitions, escape, page} from './_lib/public-football.js';

import {getSnapshot, matchScore, matchStatus} from './_lib/score-data.js';

export async function onRequestGet(context) {
  const snapshot = await getSnapshot(context);
  const matches = snapshot?.matches ?? [];
  const params = new URL(context.request.url).searchParams;
  const country = params.get('pays') || '';
  const league = params.get('competition') || '';
  const countries = [...new Set(matches.map(match => match.league?.country).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'fr'));
  const regional = matches.filter(match => !country || match.league?.country === country);
  const leagues = [...new Map(regional.filter(match => match.league?.id != null)
    .map(match => [String(match.league.id), match.league.name || 'Football'])).entries()]
    .sort((a, b) => a[1].localeCompare(b[1], 'fr'));
  const options = (rows, selected) => rows.map(([value, name]) =>
    `<option value="${escape(value)}"${value === selected ? ' selected' : ''}>${escape(name)}</option>`).join('');
  const filters = snapshot ? `<form class="links score-filters" action="/scores" method="get">
    <label>Pays<select name="pays"><option value="">Tous les pays</option>${options(countries.map(name => [name, name]), country)}</select></label>
    <label>Compétition<select name="competition"><option value="">Toutes les compétitions</option>${options(leagues, league)}</select></label>
    <button type="submit">Filtrer</button>
    ${country || league ? '<a href="/scores">Réinitialiser</a>' : ''}
    </form>` : '';
  const groups = new Map();
  for (const match of regional) {
    if (league && String(match.league?.id) !== league) continue;
    const key = String(match.league?.id);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(match);
  }
  const featured = [{id:2,name:'Ligue des champions'}, ...competitions, {id:5,name:'Ligue des nations'}];
  const order = [...new Set([...featured.map(row=>String(row.id)),...groups.keys()])];
  const selected = order.filter(key=>groups.has(key));
  const content = selected.map(key=>{
    const matches=groups.get(key);
    const name=featured.find(row=>String(row.id)===key)?.name || matches[0].league?.name || 'Autres matchs';
    return `<section><h2>${escape(name)}</h2><div class="table-wrap"><table><thead><tr>
<th scope="col">Match</th><th scope="col">Score</th><th scope="col">Statut</th></tr></thead><tbody>${matches.map(match=>{
      const score = matchScore(match);
      const status = matchStatus(match, snapshot);
      const href = '/matchs/' + encodeURIComponent(String(match.id));
      return `<tr><th scope="row"><a href="${escape(href)}">${clubBadge(match.home?.logo)}${escape(match.home?.name)} – ${clubBadge(match.away?.logo)}${escape(match.away?.name)}</a></th>
<td class="score">${escape(score)}</td><td>${escape(status)}</td></tr>`;
    }).join('')}</tbody></table></div></section>`;
  }).join('');
  return page({
    path:'/scores',title:'Scores et résultats des matchs de football',
    description:'Retrouvez les scores, résultats et matchs à venir des grands championnats de football sur FootChrono.',
    heading:'Scores et matchs de football',
    content:filters+'<p><a href="/#page=matches">Ouvrir le direct et tous les filtres</a></p>'+
      (content || '<p>'+(snapshot?'Aucun match pour ces filtres.':'Scores temporairement indisponibles.')+'</p>'),
    status:snapshot?200:503,cache:30, ads:Boolean(content),
    style:'.score-filters{align-items:end}.score-filters label{display:grid;gap:.25rem;min-width:0}.score-filters select,.score-filters button{min-height:44px;font:inherit;max-width:100%}',
  });
}
