# Free Your Mind Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un skill que delega el razonamiento de una tarea de código a la web de Gemini y aplica los archivos devueltos sin que el cliente los lea.

**Architecture:** `relay.mjs` valida rutas, empaqueta, aplica y prueba; no sabe nada de Gemini. Recibe un "model" con tres funciones, que `gemini.mjs` implementa sobre la línea de comandos de `chrome-devtools-mcp`.

**Tech Stack:** Node.js ESM sin dependencias en el repo, `node:test`, git, `chrome-devtools-mcp@1.17.0` instalado globalmente, Chrome 144+.

**Después de ejecutarlo:** el adaptador pasó de `chrome-devtools-mcp` a `playwright-cli`; manda el spec.

**Spec:** [2026-12-30-free-your-mind-design.md](../specs/2026-12-30-free-your-mind-design.md)

## Global Constraints

- Node `^20.19.0 || ^22.12.0 || >=23`. Sin dependencias nuevas en `package.json`.
- Windows y Linux. Las rutas declaradas se normalizan a `/`.
- Nunca se envía ni escribe `.env*`, lo ignorado por git, `.git`, ni nada fuera del repo.
- Los tests solo corren si se pasa `--test`. Máximo dos rondas de corrección.
- Ante login, captcha, límite o página irreconocible se detiene. Sin reintentos.
- Los temporales viven en `~/.free-your-mind/`, fuera del repo.
- Estados que se imprimen: `enviado`, `listo`, `bloqueado: <causa>`.
- Solo `gemini.mjs` nombra a Gemini o al navegador ([Providers](../../../rules/providers.md)), con la URL del contrato en un comentario.
- Nombres Verbo + Sustantivo + contexto. Errores: `throw new Error(<causa en español>)`.
- Trabajo en la rama `feat/free-your-mind`, no en `main`. El primer commit incluye el spec y este plan.

## Review Focus

1. Un archivo con bloques ``` dentro (casi todo el Markdown de este repo), o una respuesta cortada: se rechaza la respuesta completa, no se escribe un archivo a medias (Tarea 2).
2. Archivo con CRLF o BOM: se conservan (Tarea 2).
3. El skill invocado por un symlink (`.claude/skills/...`): el script corre igual (Tarea 3).
4. Rutas con `\` o `./`: valen lo mismo que con `/` (Tarea 1).
5. Archivo binario o no UTF-8 en `--read`: se rechaza antes de enviar (Tarea 1).

## Archivos

```text
.agents/skills/free-your-mind/SKILL.md
.agents/skills/free-your-mind/scripts/relay.mjs
.agents/skills/free-your-mind/scripts/gemini.mjs
cli/test/free-your-mind.test.mjs
README.md, README.es.md          (modificar)
```

`cli/test/free-your-mind.test.mjs` sigue el estilo de `cli/test/ops.test.mjs`. Define un helper `makeRepo(files: Record<string,string|Buffer>): string`: directorio temporal con `git init`, archivos escritos y limpieza en `afterEach`.

Comando de test de todas las tareas: `node --test cli/test/free-your-mind.test.mjs`.

---

### Task 1: Validar rutas y empaquetar

**Files:** Create `scripts/relay.mjs`, `cli/test/free-your-mind.test.mjs`.

**Interfaces — Produces:**
- `checkFilePaths(repo: string, readPaths: string[], newPaths: string[]): {read: string[], create: string[]}` (normalizadas, relativas, con `/`)
- `packFileBundle(repo: string, readPaths: string[]): {bundle: string, snapshot: Map<string, Buffer>}`
- `MAX_BUNDLE_BYTES = 500_000`

- [ ] **Step 1: Escribir los tests**

```js
it('refuses paths that must never travel', () => {
  const repo = makeRepo({ 'a.js': 'x', '.env': 'K=1', '.gitignore': 'secret.txt\n', 'secret.txt': 's' });
  for (const bad of ['../out.js', '.env', 'secret.txt', '.git/config', path.join(os.tmpdir(), 'x.js')])
    assert.throws(() => checkFilePaths(repo, [bad], []), /ruta rechazada/);
  assert.throws(() => checkFilePaths(repo, [], ['a.js']), /ya existe/);
  assert.throws(() => checkFilePaths(repo, ['nope.js'], []), /no existe/);
});

it('refuses a symlink that leaves the repo', /* symlink de directorio 'junction' hacia otro tempDir; assert.throws /ruta rechazada/ para leer y para crear debajo */);

it('treats backslashes and ./ as the same path', () => {
  const repo = makeRepo({ 'src/a.js': 'x' });
  assert.deepEqual(checkFilePaths(repo, ['.\\src\\a.js'], ['./src/b.js']), { read: ['src/a.js'], create: ['src/b.js'] });
});

it('packs files with their path and refuses binary or oversized input', () => {
  const repo = makeRepo({ 'a.js': 'const a = 1;\n', 'b.bin': Buffer.from([0, 255]), 'c.txt': 'x'.repeat(MAX_BUNDLE_BYTES + 1) });
  assert.match(packFileBundle(repo, ['a.js']).bundle, /^=== FILE: a\.js ===\nconst a = 1;\n/);
  assert.throws(() => packFileBundle(repo, ['b.bin']), /binario/);
  assert.throws(() => packFileBundle(repo, ['c.txt']), /demasiado grande/);
});
```

- [ ] **Step 2: Correr y verificar que falla** (módulo inexistente).
- [ ] **Step 3: Implementar.** `realpathSync` sobre el archivo, o sobre el ancestro existente más cercano si es nuevo. `.git` se compara sin distinguir mayúsculas. Ignorados con `git check-ignore -q` vía `spawnSync` sin shell. Binario: contiene `\0` o `TextDecoder('utf-8', {fatal: true})` falla.
- [ ] **Step 4: Correr y verificar que pasa.**
- [ ] **Step 5: Commit** `Add path guard and bundle for free-your-mind`.

### Task 2: Leer y aplicar la respuesta

**Files:** Modify `scripts/relay.mjs`, el test.

**Interfaces — Consumes:** `snapshot` y las rutas de la Tarea 1.
**Produces:**
- `readReplyFiles(blocks: string[], allowed: string[]): Map<string, string>`
- `applyReplyFiles(repo: string, files: Map<string,string>, snapshot: Map<string,Buffer>): string[]` (rutas escritas; actualiza `snapshot`)

Cada bloque válido tiene `FILE: <ruta>` como primera línea y `END: <ruta>` como última.

- [ ] **Step 1: Escribir los tests**

```js
const block = (p, body) => `FILE: ${p}\n${body}\nEND: ${p}`;

it('rejects the whole reply on an undeclared or unfinished block', () => {
  assert.throws(() => readReplyFiles([block('z.js', '1')], ['a.js']), /ruta no declarada/);
  assert.throws(() => readReplyFiles([block('a.js', '1'), 'FILE: b.md\ntext'], ['a.js', 'b.md']), /incompleto/);
  assert.throws(() => readReplyFiles([], ['a.js']), /sin archivos/);
});

it('does not write anything when one file changed meanwhile', () => {
  const repo = makeRepo({ 'a.js': '1\n', 'b.js': '2\n' });
  const { snapshot } = packFileBundle(repo, ['a.js', 'b.js']);
  fs.writeFileSync(path.join(repo, 'b.js'), 'mine\n');
  assert.throws(() => applyReplyFiles(repo, new Map([['a.js', 'A'], ['b.js', 'B']]), snapshot), /cambió/);
  assert.equal(fs.readFileSync(path.join(repo, 'a.js'), 'utf8'), '1\n');
});

it('keeps CRLF and BOM, and ends new files with one LF', () => {
  const repo = makeRepo({ 'a.js': '\uFEFFone\r\ntwo\r\n' });
  const { snapshot } = packFileBundle(repo, ['a.js']);
  applyReplyFiles(repo, new Map([['a.js', 'x\ny'], ['d/n.js', 'z\n\n']]), snapshot);
  assert.equal(fs.readFileSync(path.join(repo, 'a.js'), 'utf8'), '\uFEFFx\r\ny\r\n');
  assert.equal(fs.readFileSync(path.join(repo, 'd/n.js'), 'utf8'), 'z\n');
});
```

- [ ] **Step 2: Correr y verificar que falla.**
- [ ] **Step 3: Implementar.** Comprobar todo antes de escribir; si una escritura falla, restaurar lo ya escrito. Un bloque que no empieza con `FILE:` se ignora.
- [ ] **Step 4: Correr y verificar que pasa.**
- [ ] **Step 5: Commit** `Apply model replies all or nothing`.

### Task 3: Orquestar y exponer el comando

**Files:** Modify `scripts/relay.mjs`, el test.

**Interfaces — Consumes:** Tareas 1 y 2.
**Produces:**
- El contrato "model" (lo cumple la Tarea 4): `{ openThread(): void, askModel(prompt: string, bundle: string|null): {blocks: string[]}, closeThread(): void }`
- `runRelayTask({repo, task, readPaths, newPaths, testCommand, model, print}): number`, salida `0` listo, `1` tests fallan, `2` bloqueado
- `node relay.mjs --task <archivo> --read <ruta>... [--new <ruta>...] [--test "<comando>"] [--repo <dir>]`

Comportamiento:
- El prompt es la tarea más las reglas de formato: un bloque de código por archivo, contenido completo, marcas `FILE:` / `END:`, solo las rutas permitidas.
- El paquete viaja en la primera pregunta. Las rondas de corrección van al mismo hilo con `bundle = null` y los últimos 6.000 caracteres de la salida del test.
- `--test` corre con `shell: true` en el repo; el texto viene de la persona o del proyecto, nunca del modelo.
- Final: estado, `archivos: …`, `tests: pasan | fallan | no corrieron`, `git diff --stat -- <rutas>` y `nuevo: <ruta>` por archivo creado. No se toca el índice de git.
- `closeThread` solo si no quedó bloqueado, para que la persona vea la pestaña.

- [ ] **Step 1: Escribir los tests** con un model falso que devuelve respuestas en cola y registra sus llamadas.

```js
it('writes files and runs nothing without --test', () => { /* código 0; salida incluye 'enviado', 'listo', 'tests: no corrieron' y nunca el contenido del archivo */ });
it('asks for at most two fixes', () => { /* testCommand: 'node -e "process.exit(1)"'; código 1; 3 llamadas a askModel; las dos últimas con bundle null */ });
it('reports a model failure as blocked', () => { /* askModel lanza 'sin sesión'; código 2; salida /bloqueado: sin sesión/; closeThread no se llamó */ });
it('runs when invoked through a symlinked folder', () => { /* junction al directorio scripts; spawnSync node <link>/relay.mjs sin argumentos; status 2 y stdout /bloqueado: .*--task/ */ });
```

- [ ] **Step 2: Correr y verificar que falla.**
- [ ] **Step 3: Implementar.** Flags con `util.parseArgs`. `main` importa `./gemini.mjs` con `import()` dinámico después de validar los argumentos. Es principal si `realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)`.
- [ ] **Step 4: Correr y verificar que pasa.**
- [ ] **Step 5: Commit** `Add the free-your-mind relay command`.

### Task 4: Adaptador de Gemini

**Files:** Create `scripts/gemini.mjs`; modify el test.

**Interfaces — Produces:** `createGeminiModel({runTool?: (args: string[]) => string, workDir?: string}): model`. `runTool` por defecto ejecuta, sin shell, `node <npm root -g>/chrome-devtools-mcp/<bin['chrome-devtools']>`.

Valores:
- Versión exigida `1.17.0`; si falta: `instala: npm install -g chrome-devtools-mcp@1.17.0`.
- Si `status` no dice `daemon is not running`, se bloquea: un solo prompt a la vez y no se toca la sesión de otro.
- `start --autoConnect --performanceCrux=false --usageStatistics=false --workspace=<workDir> --idleTimeout=30m`, con `CHROME_DEVTOOLS_MCP_NO_USAGE_STATISTICS=1`.
- `new_page https://gemini.google.com/app --output-format=json --rpc-timeout=150s`; la pestaña es el id mayor de esa URL.
- En la página: `evaluate_script --sourcePath <js> --pageId <id> --filePath <json>`. Editor `.ql-editor`; adjunto `bundle.txt` por el `input[type=file]` que acepta `.txt`; enviar `button.send-button` o `aria-label` `Enviar mensaje` / `Send message`; respuesta `model-response`; bloques `code-block code, pre code` por `textContent`.
- Lista la respuesta cuando hay un `model-response` nuevo, sin botón de detener, y su texto no cambia en dos lecturas de 4 s. Límite por pregunta: 5 minutos.
- `closeThread`: `close_page` y `stop`. Si `openThread` o `askModel` fallan, `stop` y la pestaña queda abierta.
- Borra los temporales de la corrida en `closeThread`.

- [ ] **Step 1: Escribir los tests** con un `runTool` falso.

```js
it('refuses to share a running browser daemon', () => { /* status responde 'running'; openThread lanza /otra sesión/; no hubo 'start' */ });
it('stops before sending when the page is not usable', () => { /* evaluate_script escribe {err:'editor con borrador'}; askModel lanza /borrador/; hubo 'stop' y no 'close_page' */ });
it('returns the reply blocks', () => { /* envío {count:0,left:0}, luego dos lecturas iguales; deepEqual(askModel('p','b').blocks, ['FILE: a\n1\nEND: a']) */ });
```

- [ ] **Step 2: Correr y verificar que falla.**
- [ ] **Step 3: Implementar.** El JS de página se escribe a un archivo en `workDir`; prompt y paquete se insertan con `JSON.stringify`, nunca concatenados. Comentario con la URL: `https://github.com/ChromeDevTools/chrome-devtools-mcp/blob/main/docs/cli.md`.
- [ ] **Step 4: Correr y verificar que pasa.**
- [ ] **Step 5: Commit** `Add the Gemini adapter`.

### Task 5: Skill, README y prueba real

**Files:** Create `SKILL.md`; modify `README.md`, `README.es.md`.

- [ ] **Step 1: Escribir `SKILL.md`** con frontmatter `name: free-your-mind` y la referencia a *Free Your Mind* de En Vogue. Debe decir:
  - Se activa con `free your mind`, "que lo razone Gemini" o "delega a Gemini".
  - El cliente elige rutas sin leer su contenido y no lee los archivos devueltos.
  - `--test` ejecuta código escrito por Gemini con los permisos de la persona; el código y la salida de los tests van a Google.
  - Preparación: activar la depuración remota en `chrome://inspect/#remote-debugging`, aceptar el aviso de Chrome, instalar el paquete (pedir permiso antes). La conexión ve todo el perfil.
  - La ruta del script es relativa a la carpeta del skill. Puede tardar más de 10 minutos: correr en segundo plano si el cliente puede.
  - Ante `bloqueado`, decir la causa; no reintentar ni resolver la tarea en su lugar sin preguntar.
- [ ] **Step 2: Agregar una fila** en la tabla de skills de `README.md` y de `README.es.md`, después de la de `cat-and-mouse`.
- [ ] **Step 3: Correr todo:** `./cli/build.sh` y `npm test`. Esperado: 0 fallos.
- [ ] **Step 4: Prueba real con corrección forzada.** En un repo temporal: `sum.mjs` vacío y un `sum.test.mjs` que **no** se envía y exige `sum([]) === 0` y `TypeError` para `['1']`. Tarea: "implementa y exporta sum(list)". Correr con `--read sum.mjs --test "node --test"`. Esperado: `enviado`, al menos una ronda de corrección, `listo`, `tests: pasan`. Si pasa a la primera, endurecer el requisito oculto y repetir una vez.
- [ ] **Step 5: Commit** `Add the free-your-mind skill`.
