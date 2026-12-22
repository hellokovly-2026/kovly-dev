import { HttpsError, onCall } from 'firebase-functions/v2/https';

import {
  anthropicApiKey,
  htmlToText,
  readRecipeWithAi,
  RECIPE_IMAGE_TYPES,
  toLegacyLine,
  type AiIngredient,
  type RecipeImage,
  type RecipeImageType,
} from './recipeAi';

// Lecture d'une page de recette : passe par une Cloud Function (pas de CORS
// côté web, pas d'appel tiers depuis le client). Ne fait que télécharger la
// page et en extraire les données brutes (nom, portions, lignes
// d'ingrédients) ; le découpage quantité / unité / nom se fait dans l'app
// (src/features/trips/recipeImport.ts), pour pouvoir l'ajuster sans
// redéployer la fonction.

export interface RecipeImportResult {
  // 'structured' : données schema.org Recipe trouvées (JSON-LD ou
  // microdonnées) ; 'none' : page lue mais sans liste d'ingrédients.
  source: 'structured' | 'none';
  site: string;
  title: string | null;
  servings: number | null;
  // Catégorie schema.org (« Dessert », « Plat principal »…), sert à
  // proposer le type de plat. Absente des versions précédentes.
  category: string | null;
  ingredients: string[];
  // Présents seulement quand l'agent IA a lu la page ou le texte (repli) :
  // ingrédients déjà découpés dans les unités de l'app. `ingredients`
  // garde des lignes équivalentes pour les versions de l'app qui les
  // ignorent (1.2.0).
  readBy?: 'ai';
  aiIngredients?: AiIngredient[];
}

const MAX_PASTED_TEXT = 8000;
// Photo : 5 Mo maximum côté IA, soit environ 6,9 millions de caractères en
// base64 (la requête callable plafonne elle-même à 10 Mo).
const MAX_IMAGE_BASE64 = 6_900_000;

async function aiResult(
  source: string | RecipeImage,
  site: string,
  fallbackTitle: string | null
): Promise<RecipeImportResult | null> {
  const recipe = await readRecipeWithAi(source);
  if (!recipe) return null;
  return {
    source: 'structured',
    site,
    title: recipe.title ?? fallbackTitle,
    servings: recipe.servings,
    category: recipe.category,
    ingredients: recipe.ingredients.map(toLegacyLine),
    readBy: 'ai',
    aiIngredients: recipe.ingredients,
  };
}

const FETCH_TIMEOUT_MS = 8000;
const MAX_HTML_BYTES = 3 * 1024 * 1024;
const MAX_INGREDIENTS = 40;
const MAX_LINE_LENGTH = 200;

// Refuse les adresses internes (localhost, réseaux privés, métadonnées
// cloud) : la fonction ne doit pas servir de relais vers l'infrastructure.
function isForbiddenHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.internal') || host.endsWith('.local')) {
    return true;
  }
  if (host === 'metadata.google.internal' || host === '0.0.0.0' || host === '::1' || host === '::') return true;
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    return (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    );
  }
  // Toute adresse IPv6 littérale est refusée (les sites de recettes ont un nom).
  return host.includes(':');
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  eacute: 'é',
  egrave: 'è',
  ecirc: 'ê',
  agrave: 'à',
  acirc: 'â',
  ccedil: 'ç',
  ocirc: 'ô',
  ucirc: 'û',
  ugrave: 'ù',
  icirc: 'î',
  iuml: 'ï',
  euml: 'ë',
  oelig: 'œ',
  frac12: '½',
  frac14: '¼',
  frac34: '¾',
  deg: '°',
  rsquo: '’',
  lsquo: '‘',
};

function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+\d*);/gi, (match, entity: string) => {
    if (entity[0] === '#') {
      const code = entity[1] === 'x' || entity[1] === 'X' ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : match;
    }
    return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
  });
}

function cleanText(value: unknown): string {
  if (typeof value !== 'string') return '';
  return decodeEntities(value.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_LINE_LENGTH);
}

function isRecipeNode(node: unknown): node is Record<string, unknown> {
  if (!node || typeof node !== 'object') return false;
  const type = (node as Record<string, unknown>)['@type'];
  const types = Array.isArray(type) ? type : [type];
  return types.some((t) => typeof t === 'string' && t.toLowerCase() === 'recipe');
}

// Parcourt un bloc JSON-LD (objet, tableau, @graph, mainEntity…) à la
// recherche du premier nœud de type Recipe.
function findRecipeNode(node: unknown, depth = 0): Record<string, unknown> | null {
  if (depth > 6 || !node || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findRecipeNode(child, depth + 1);
      if (found) return found;
    }
    return null;
  }
  if (isRecipeNode(node)) return node;
  const record = node as Record<string, unknown>;
  for (const key of ['@graph', 'mainEntity', 'mainEntityOfPage', 'itemListElement', 'item']) {
    const found = findRecipeNode(record[key], depth + 1);
    if (found) return found;
  }
  return null;
}

function parseServings(value: unknown): number | null {
  const candidates = Array.isArray(value) ? value : [value];
  for (const candidate of candidates) {
    if (typeof candidate === 'number' && candidate > 0) return Math.round(candidate);
    if (typeof candidate === 'string') {
      const match = candidate.match(/\d+/);
      if (match) {
        const n = Number(match[0]);
        if (n > 0 && n <= 100) return n;
      }
    }
  }
  return null;
}

function firstText(value: unknown): string | null {
  const candidates = Array.isArray(value) ? value : [value];
  for (const candidate of candidates) {
    const text = cleanText(candidate);
    if (text) return text;
  }
  return null;
}

function extractJsonLdRecipe(
  html: string
): Pick<RecipeImportResult, 'title' | 'servings' | 'category' | 'ingredients'> | null {
  const scripts = html.matchAll(/<script[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi);
  for (const [, raw] of scripts) {
    let data: unknown;
    try {
      data = JSON.parse(raw.trim());
    } catch {
      continue;
    }
    const recipe = findRecipeNode(data);
    if (!recipe) continue;
    const rawIngredients = recipe.recipeIngredient ?? recipe.ingredients;
    const ingredients = (Array.isArray(rawIngredients) ? rawIngredients : [rawIngredients])
      .map(cleanText)
      .filter((line) => line.length > 0)
      .slice(0, MAX_INGREDIENTS);
    return {
      title: cleanText(recipe.name) || null,
      servings: parseServings(recipe.recipeYield ?? recipe.yield),
      category: firstText(recipe.recipeCategory),
      ingredients,
    };
  }
  return null;
}

// Repli microdonnées : <li itemprop="recipeIngredient">…</li>.
function extractMicrodataIngredients(html: string): string[] {
  const lines: string[] = [];
  const pattern = /<(\w+)[^>]*itemprop\s*=\s*["'](?:recipeIngredient|ingredients)["'][^>]*>([\s\S]*?)<\/\1>/gi;
  for (const [, , inner] of html.matchAll(pattern)) {
    const line = cleanText(inner);
    if (line) lines.push(line);
    if (lines.length >= MAX_INGREDIENTS) break;
  }
  return lines;
}

function extractMetaTitle(html: string): string | null {
  const og =
    html.match(/<meta[^>]+property\s*=\s*["']og:title["'][^>]*content\s*=\s*["']([^"']*)["']/i) ??
    html.match(/<meta[^>]+content\s*=\s*["']([^"']*)["'][^>]*property\s*=\s*["']og:title["']/i);
  const title = og?.[1] ?? html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  // Une légende Instagram entière peut servir de titre : on n'en garde que
  // la première ligne, sans « X sur Instagram : " ».
  const firstLine = decodeEntities(title ?? '')
    .split(/\r?\n/)[0]
    .replace(/^.{0,60}\s(sur|on)\s(Instagram|TikTok|Facebook)\s?:\s*["“]?/i, '')
    .replace(/["”]\s*$/, '');
  return cleanText(firstLine).slice(0, 80) || null;
}

async function readLimited(response: Response): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done || !value) break;
    chunks.push(value);
    total += value.byteLength;
    if (total >= MAX_HTML_BYTES) {
      await reader.cancel();
      break;
    }
  }
  return new TextDecoder('utf-8').decode(Buffer.concat(chunks));
}

export const importRecipe = onCall(
  { region: 'europe-west1', timeoutSeconds: 60, secrets: [anthropicApiKey], maxInstances: 10 },
  async (request): Promise<RecipeImportResult> => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'Connecte-toi pour lire une recette.');
    }

    // Photo d'une recette (page de livre, fiche manuscrite…).
    if (request.data?.image && typeof request.data.image === 'object') {
      const { data, mediaType } = request.data.image as { data?: unknown; mediaType?: unknown };
      if (
        typeof data !== 'string' ||
        !data ||
        data.length > MAX_IMAGE_BASE64 ||
        !RECIPE_IMAGE_TYPES.includes(mediaType as RecipeImageType)
      ) {
        throw new HttpsError('invalid-argument', 'Photo invalide ou trop lourde.');
      }
      const fromAi = await aiResult({ data, mediaType: mediaType as RecipeImageType }, '', null);
      return fromAi ?? { source: 'none', site: '', title: null, servings: null, category: null, ingredients: [] };
    }

    // Texte collé que l'app n'a pas su découper (envoyé seulement par les
    // versions de l'app qui ont l'agent recette).
    if (typeof request.data?.text === 'string') {
      const text = request.data.text.trim().slice(0, MAX_PASTED_TEXT);
      const fromAi = text ? await aiResult(text, '', null) : null;
      return fromAi ?? { source: 'none', site: '', title: null, servings: null, category: null, ingredients: [] };
    }

    const rawUrl = typeof request.data?.url === 'string' ? request.data.url.trim() : '';
    let url: URL;
    try {
      url = new URL(rawUrl);
    } catch {
      throw new HttpsError('invalid-argument', 'Lien invalide.');
    }
    if ((url.protocol !== 'https:' && url.protocol !== 'http:') || isForbiddenHost(url.hostname) || url.username || url.password) {
      throw new HttpsError('invalid-argument', 'Lien invalide.');
    }

    let response: Response;
    try {
      response = await fetch(url.toString(), {
        redirect: 'follow',
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; MomentsRecipeReader/1.0)',
          Accept: 'text/html,application/xhtml+xml',
          'Accept-Language': 'fr,en;q=0.8',
        },
      });
    } catch {
      throw new HttpsError('unavailable', 'Impossible de lire cette page.');
    }

    // Une redirection ne doit pas mener vers une adresse interne.
    const finalUrl = new URL(response.url || url.toString());
    if (isForbiddenHost(finalUrl.hostname)) {
      throw new HttpsError('invalid-argument', 'Lien invalide.');
    }
    if (!response.ok) {
      throw new HttpsError('unavailable', 'Impossible de lire cette page.');
    }

    const html = await readLimited(response);
    const site = finalUrl.hostname.replace(/^www\./, '');
    const structured = extractJsonLdRecipe(html);

    if (structured && structured.ingredients.length > 0) {
      return { source: 'structured', site, ...structured };
    }

    const microdata = extractMicrodataIngredients(html);
    const title = structured?.title ?? extractMetaTitle(html);
    if (microdata.length > 0) {
      return {
        source: 'structured',
        site,
        title,
        servings: structured?.servings ?? null,
        category: structured?.category ?? null,
        ingredients: microdata,
      };
    }
    // Ni fiche recette ni microdonnées (petit blog) : l'agent IA lit la page.
    const fromAi = await aiResult(htmlToText(html), site, title);
    if (fromAi) return fromAi;
    return {
      source: 'none',
      site,
      title,
      servings: structured?.servings ?? null,
      category: structured?.category ?? null,
      ingredients: [],
    };
  }
);
