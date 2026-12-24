import {AddonCollectError, type AddonDefinition} from '#cornelius/addons';

const targets = ['Plex','Images','Vidéo','Commandes'] as const;
const verbs = ['Ouvrir','Agrandir','Réduire','Plein écran','Fermer','Tout fermer','Conserver','Préciser','Disponible'] as const;
type Target = typeof targets[number];
type Action = typeof verbs[number];
type Command = {action:Action; target:Target|null};

// Normalisation et vocabulaire de C022, limités aux actions de fenêtre.
function normalize(value:string) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
const aliases = new Map<string,Target>([
  ['plex','Plex'],['image','Images'],['images','Images'],['photos','Images'],['galerie','Images'],
  ['video','Vidéo'],['videos','Vidéo'],['lecteur','Vidéo'],['commandes','Commandes'],['controles','Commandes']
]);
export function parseWindow(value:string): Command {
  const unknown:Command={action:'Préciser',target:null};
  const text=normalize(value).replace(/^(?:cornelius |peux tu |pourrais tu )+/,'')
    .replace(/ (?:s il te plait|merci)$/,'');
  if (/^(?:laisse|garde) (?:les )?(?:(?:3|trois) )?autres ouvertes$/.test(text))
    return {action:'Conserver',target:null};
  if (/^(?:ferme|fermer|masque) (?:toutes )?les fenetres$/.test(text))
    return {action:'Tout fermer',target:null};
  const request=text.replace(/ (?:et )?(?:laisse|garde) les (?:(?:3|trois) )?autres ouvertes$/,'');
  const match=/^(affiche|ouvre|montre|agrandis|agrandir|zoom sur|reduis|reduire|minimise|retrecis|restaure|ferme|fermer|masque|mets|passe|bascule) (?:moi )?(?:la fenetre |le panneau )?(?:de |des |les |la |le )?([a-z]+)( en plein ecran)?$/.exec(request);
  if (!match) return unknown;
  const target=aliases.get(match[2]!);
  if (!target) return unknown;
  const verb=match[1]!;
  if (match[3]) return /^(mets|passe|bascule|affiche|ouvre)$/.test(verb) ? {action:'Plein écran',target} : unknown;
  if (/^(mets|passe|bascule)$/.test(verb)) return unknown;
  const action:Action=/^(ferme|masque)/.test(verb) ? 'Fermer' :
    /^(agrand|zoom)/.test(verb) ? 'Agrandir' :
    /^(redu|mini|retre|restaure)/.test(verb) ? 'Réduire' : 'Ouvrir';
  return {action,target};
}

const addon:AddonDefinition<Record<string,never>,Command>={
  id:'snowtek_windows',
  apiVersion:1,
  minCoreVersion:'0.5.0',
  version:'0.1.1',
  sourceLabel:'Fenêtres',
  display:{name:'SNOWTEK Windows',description:'Commandes de fenêtres locales du miroir.',example:{label:'Mes fenêtres',ref:'fenetres'}},
  configVersion:1,configDefaults:{},configSchema:{type:'object',properties:{},required:[],additionalProperties:false},
  dataVersion:1,freshMs:5000,dataSchema:{type:'object',additionalProperties:false,required:['action','target'],
    properties:{action:{enum:[...verbs]},target:{enum:[...targets,null]}}},
  tools:[{name:'window',description:'Pilote les fenêtres Plex, Images, Vidéo et Commandes du miroir. Transmets la phrase complète telle quelle. Pour le catalogue, utiliser SNOWTEK Plex. Ne jamais arrêter un service.',
    query:{maxLength:180},parameters:{type:'object',required:['instanceRef','query'],additionalProperties:false,
      properties:{instanceRef:{type:['string','null']},query:{type:'string',minLength:1,maxLength:180}}}}],
  async collect(ctx){
    if (!ctx.instance.enabled || !ctx.instance.profileId || ctx.play)
      throw new AddonCollectError('forbidden','Source personnelle active requise.');
    return {data:ctx.query ? parseWindow(ctx.query) : {action:'Disponible',target:null}};
  },
  present(snapshot){
    const command=snapshot.data;
    const action=command?.action ?? 'Préciser';
    return {title:'Fenêtres SNOWTEK',primaryValue:action,subtitle:command?.target ?? null,
      description:null,items:[],summary:action==='Préciser' ? 'Précisez une fenêtre et une action.' :
      action==='Disponible' ? 'Outil disponible.' : 'Commande transmise au miroir, exécution locale à vérifier.'};
  }
};
export default addon;
