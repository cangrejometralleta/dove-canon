```text
 _____________
< Dove Canon >
 -------------
   \
    \
                      #*
                      *==#
                       ==*#*
                       +=++*#
                       ++++*#%
                       ++++**#%*
                       *+=+**####
                       #++***####%
       *==             #******###%%
        =-==           %******####%%#
         +=-=          %#*****#######%
            +*         ###****##%%%%#%@
              #        ##**##%%#%#####@
               %       ####%%@@%#####%
                #*      %#%@@@@@####%@
                 #+=    @@@@@@@@#%%#%
                 *+===  %@@@@@@@%%%%%
                  #++++*@@@@@@@@@@%#
                  %%#%##%@@@@@@@@%
                  #*@%@@@@@@@@@@@
                      #%%@@@@@@@@@**++
                                @@#*#%%%#*
                                  %@
```

# Dove Canon

[English](README.md)

Dove Canon es un harness para el trabajo compartido entre una persona y un
agente. Existe para proteger tu atención, y lo hace de tres maneras: mantiene
pequeño el siguiente paso, mantiene el estado fuera de tu cabeza y mantiene la
máquina dentro de su autoridad.

No va a usar toda capacidad que le des, y ese es justamente el punto. Cada
función extra es una cosa más que cargar en la mente antes de que te ayude.
**Más es un costo antes que una función.**

Este repositorio es un manifiesto y una base de código a la vez. Las reglas
dicen cómo un agente debe leer, escribir y colaborar aquí. Los valores y
patrones dicen por qué, para que puedas inspeccionar las razones y
discutirlas.

El harness está hecho para volverse innecesario. Lo que debería quedar es el
aprendizaje.

Estás en la entrada técnica. Si quieres saber por qué existen estas ideas, la
[Presentación](docs/presentation.es.md) cuenta esa historia. Esta página
muestra la arquitectura, las operaciones y los chequeos que las vuelven
concretas. Los documentos enlazados están en inglés, salvo la presentación.

## Por dónde Empezar

- Para entender el manifiesto, lee [Values](VALUES.md), [Rules](RULES.md) y
  [Patterns](PATTERNS.md).
- Para trabajar como agente, empieza en [AGENTS.md](AGENTS.md) y luego lee
  [Rules](RULES.md).
- Para ver las reglas en ejecución, abre el
  [servicio School](examples/school/README.md).
- Para instalar el Canon completo o solo la mini skill, ve a
  [Instalar Dove](#instalar-dove).

## Qué hace el Harness

Las sesiones son desechables. El harness es lo que les sobrevive: guarda el
contexto, acota lo que un agente puede hacer a continuación y convierte la
experiencia repetida en un Canon que puedes inspeccionar.

```text
Persona      aporta intención, criterio y autoridad
Harness      guarda contexto, reglas, operaciones y límites
Agente       lee el estado actual y da un paso verificable
```

Una sesión normal es corta a propósito:

```text
yo-yo-yo          reconstruye el Contexto y nombra un siguiente Paso
gimme-gimme-gimme presenta hasta tres caminos y espera una elección
next-episode      toma y verifica un Paso; si no hay uno nombrado, deriva a opciones
remember-the-day  persiste el Estado mientras el Trabajo avanza
til               resume la sesión en tres actos breves
bye-bye-bye       deja un handoff y termina con un resumen TIL
```

Elige el Canon completo para usar el agente Dove, sus skills y el contexto que
las instrucciones enlazan. Elige la mini skill si solo quieres la voz breve de
Dove en un proyecto existente. [Instalar Dove](#instalar-dove) explica ambas
rutas.

El conocimiento cruza el mismo tipo de frontera. La experiencia en bruto se
queda en `chaos/`. Una vez quitada la persona, lo que queda puede volverse una
story. Solo el aprendizaje que sobrevive a la revisión se vuelve un valor, una
regla o un patrón. El sistema puede generar y comparar; la persona decide qué
gobierna.

Los ejemplos son donde corren las reglas de arquitectura. El servicio school se
genera desde un contrato, una especificación y una forma que viven fuera de su
código, y sus versiones en Go, Java y TypeScript responden las mismas
solicitudes de la misma manera.

Lo que buscamos es un trabajo que puedas entender, verificar y retomar después
de una interrupción.

## El Mapa del Repositorio

```text
VALUES.md   el Porqué      creencias, en values/
RULES.md    el Cómo        reglas verificables, en rules/
PATTERNS.md el Dónde       raíces que se repiten, en patterns/
AGENTS.md   el Puntero     lo que un agente carga solo
.agents/    agents/ y skills/, las operaciones
cli/        CLI instalador @joacorandom/dove (`build.sh` y `run.sh`)
examples/   school/ en Go, Java y TypeScript; specs/ guarda lo que los genera
docs/       la Presentación, en inglés y en español
stories/    STORY.md, stories/ y chaos/: contexto, aún no canon
```

El resto de esta página sigue ese mapa. Primero el manifiesto, después el
código que lo corre, y al final las operaciones que un agente realiza aquí.

## El Manifiesto

Tres documentos lo sostienen: [Values](VALUES.md), [Rules](RULES.md) y
[Patterns](PATTERNS.md). [AGENTS.md](AGENTS.md) dirige al agente hacia el Canon
actual y le indica leer primero las reglas.

### Main es el único Canon

El Canon es el head de `main`, y nada más. Los releases estables nombran
snapshots útiles para distribuir, mientras `main` sigue siendo la fuente
actual. Si tu proyecto fija un release, estás siguiendo un fork, y está bien
mientras lo sepas. `1.0.0` es el UNTAG histórico y `v1.0.0` es el primer
release estable. [The Head is the Canon](rules/the-head-is-the-canon.md)
explica por qué.

### Por qué todo viene de a tres

El tres sale de una cuenta. Con `n` entidades hay `n(n-1)/2` interacciones
posibles, y la comprensión vive en las interacciones.

| Entidades | Interacciones | Lectura |
| --- | --- | --- |
| 1 | 0 | Atención, nada que relacionar |
| 2 | 1 | Una relación, y un extremo se vuelve centro |
| 3 | 3 | Cada par visible, y el ciclo se cierra |
| 4 | 6 | Más relaciones que cosas |
| 5 | 10 | Las relaciones dejan de ser contables |

Tres es el último conteo donde ambas columnas coinciden y el menor que cierra
un ciclo. Trata el número como una fuente de la que derivar. Cuando una
situación tiene cuatro categorías, conserva las cuatro y dilo. Ver
[Three over Four](patterns/three-over-four.md) y
[Count me In](patterns/count-me-in.md).

El tres no le pide al sistema que haga menos porque menos sea virtuoso.
Pregunta qué debe seguir visible para que puedas entender, interrumpir y
continuar el trabajo.

### Valores, Reglas y Patrones forman un ciclo

[RoTaTion](patterns/de-la-soul-rotation.md) conecta los tres documentos
mediante tres pares, sin centro fijo. Entra por cualquiera y sigue las
relaciones.

```mermaid
flowchart LR
    VALUES["VALUES<br/>el Porqué"] -- "el Porqué se vuelve Cómo" --> RULES["RULES<br/>el Cómo"]
    RULES -- "el Cómo Revela su Raíz" --> PATTERNS["PATTERNS<br/>el Dónde"]
    PATTERNS -- "la Raíz Fundamenta el Porqué" --> VALUES
```

Una regla debe poder ejecutarla un agente, o es un valor. Las reglas son
verificables y los valores son interpretables. Una regla marcada
*Provisional* salió de una sola práctica, y el siguiente proyecto que la
contradiga la borra.

Una segunda lectura va del propósito a la acción en tres capas:

```mermaid
flowchart TD
    PURPOSE["Propósito<br/>Cuidar la atención humana"]
    STRUCTURE["Estructura<br/>Mantener una tarea visible"]
    ACTION["Acción<br/>Escribir el siguiente paso"]
    PURPOSE -->|Orienta| STRUCTURE
    STRUCTURE -->|Concreta| ACTION
```

### Menos es más

La prosa nueva usa mayúsculas normales. Las páginas anteriores conservan las de
DeLaCase, una convención tipográfica que el proyecto probó, midió y retiró.
[Less is more](references/delacase-history.md) cuenta lo que nos enseñó.

La estructura sale de las frases: [Paragraph](rules/paragraph.md) pone primero
una afirmación, [Cadencia Dove](.agents/skills/cadencia-dove/SKILL.md) lleva la
voz y [Emoji](rules/emoji.md) marca un estado, uno por línea como máximo.

## El Código

Cada regla que gobierna código corre en [examples](examples).
[Show me the Code](patterns/show-me-the-code.md) explica por qué importa: una
regla que no puedes compilar es un valor con nombre de regla.

| Regla | Afirmación que se puede comprobar |
| --- | --- |
| [Layers](rules/layers.md) | El core no nombra ningún vendor ni socket; el compilador sostiene la frontera. |
| [Providers](rules/providers.md) | El core declara una interfaz; un port se nombra por la necesidad, nunca por el vendor. |
| [Shapes](rules/shapes.md) | La entidad nunca es el DTO: wire, business y storage son tres tipos. |
| [Failures](rules/failures.md) | Un fallo controlado lleva su respuesta; una sola función lo mapea a un status. |
| [Constants](rules/constants.md) | Las constantes globales van separadas de la configuración y se validan al arrancar. |
| [Scripts](rules/scripts.md) | Todo programa responde `build.sh` y `run.sh`, y cada uno rechaza lo que fallaría. |
| [Entrypoints](rules/entrypoints.md) | Las puertas se declaran en una lista; un shim solo llama a la lógica. |
| [Tests](rules/tests.md) | La expectativa se escribe explícita, y luego se prueba por mutación. |
| [Naming](rules/naming.md) | Verbo + sustantivo + contexto, tres palabras como máximo. |
| [Structure](rules/structure.md) | Tres tiempos por función, no tres saltos de línea. |

### El servicio School

[School](examples/school/README.md) es una API generada desde un
[Contrato](examples/specs/school/openapi.yaml), una
[Especificación](examples/specs/school/SPEC.md) y una
[Forma](examples/specs/school/SHAPE.md). Go, Java y TypeScript se generan desde
las tres fuentes y responden cincuenta solicitudes límite con el mismo status,
content type y body. Cada uno mantiene tres formas para un mismo registro, así
el wire, el negocio y el almacenamiento se validan por separado.

| | Go | Java | TypeScript |
| --- | --- | --- | --- |
| Store | GORM sobre SQLite | JDBC sobre H2 | Drizzle sobre SQLite |
| Adaptadores | stdlib, chi, gin | stdlib, spring | stdlib, express |
| Chequeo de frontera | `go list -deps` | `BoundariesTest` | `boundaries.test.ts` |

Si quieres ver qué arreglan las reglas, [The Before](examples/school/BEFORE.md)
muestra el original con cada regla rota nombrada.

```text
main       arma los actores y elige un adaptador
adapters   los únicos archivos que importan un framework
handler    el guion: declaraciones de rutas y métodos handler
app        servicios, ports del store, el cruce, la forma y el caller
school     el núcleo de negocio: sin HTTP, sin driver
store      el único paquete que importa un ORM
campus     el registro y el aviso, una oficina que cumple ambos puertos
wire       el contrato, cada forma que un cliente envía o recibe
faults     fallos controlados, cada uno con su respuesta
settings   el cargador JSON estricto, validado al arrancar
```

```sh
cd examples/school/go
go list -deps ./school             # no lista ningún vendor ni net/http
./build.sh                         # gofmt, vet, test, luego el binario
TOKEN_SECRET=s ./run.sh gin        # stdlib, chi o gin
```

Un handler responde con un valor o falla. Armar la respuesta es trabajo de
otro:

```go
func (a Handler) ShowStudentRecord(req transport.Request) (any, error) {
	id, err := app.ReadPathNumber(req)
	if err != nil {
		return nil, err
	}

	student, err := a.School.ReadStudent(school.StudentID(id))
	if err != nil {
		return nil, err
	}

	return renderStudentView(student), nil
}
```

Once líneas, tres tiempos: recibir, transformar y devolver.

### Chequeos que puedes correr

| Chequeo | Comando |
| --- | --- |
| Pares de traducción intactos | el loop de [Translations](rules/translations.md) no imprime nada |
| El core no importa vendors | `go list -deps ./school` en `examples/school/go`; el test de frontera en `java/` y `ts/` |
| Los ejemplos compilan y pasan | `./build.sh` en cada directorio de ejemplo |

## Las Operaciones

Todo lo que hay bajo `.agents/` es algo que un agente hace aquí: un agente,
Dove, y las skills que le dan nombre al trabajo recurrente.

### Dove da un paso acotado

[Dove](.agents/agents/dove.md) lee una explicación a través del manifiesto,
nombra el patrón y da un paso acotado. Interpreta en lugar de revisar: no
devuelve hallazgos ni ordena nada por severidad.

| Pieza | Dónde |
| --- | --- |
| Estilo conversacional, usable por sí solo | [.agents/skills/cadencia-dove/SKILL.md](.agents/skills/cadencia-dove/SKILL.md) |
| Rol y flujo del agente | [.agents/agents/dove.md](.agents/agents/dove.md) |
| Shim para clientes que leen TOML | [.agents/agents/dove.toml](.agents/agents/dove.toml), que carga las fuentes del rol y el estilo |
| Herramientas | `Bash`, `Read`, `Grep`, `Glob`, `Edit`, `Write` |
| Identificador | `dove` en paths y configs, Dove en prosa |

El flujo es un filtro: cada paso quita lo que el siguiente no necesita.

1. **Escuchar** lee solo lo que el pedido nombra, y no pregunta nada que pueda leer.
2. **Ver** cuenta la forma que se repite: una vez es un detalle, dos un hábito, tres un patrón.
3. **Esbozar** señala como máximo dos lugares por desenredar, cada uno con su costo.
4. **Tirar** toma el primer hilo, nombra el paso anterior y el siguiente, y se detiene.

Cada turno es un cordel con tres nudos: **tema**, **perspectiva** y
**Remate**. Cuando le entregas tres hilos, tira de uno y nombra los otros dos.

Sus límites son explícitos:

- Edita solo lo que el turno nombró, un paso por turno.
- Sin revisión, sin reescribir un archivo completo en la respuesta, y sin normalizar las mayúsculas que recibió.
- Tras tres turnos de escritura o tres archivos tocados, considera [2-become-1](.agents/skills/2-become-1/SKILL.md).

También se enlaza al ciclo de vida de la sesión. Una edición duradera llama a
`remember-the-day`. Los saludos `hey dove`, `yo dove`, `hi dove` y
`sup dove` llaman a `yo-yo-yo`. Pide `til` para
resumir la sesión desde el TIL o recap de YoYoYo anterior. La despedida
`bye dove` llama a `bye-bye-bye`, que escribe el handoff y termina con ese
resumen de tres actos. Cuando una digresión deja pendiente el
propósito original, Dove ofrece `sexy back` para volver. En conversación usa
mayúsculas normales y deja que los tres tiempos guíen la respuesta sin repetir
sus etiquetas. El quipu detrás de esa forma del turno se cuenta en la
[Presentación](docs/presentation.es.md).

Los nombres son canciones a propósito. `sexy back` recuerda *SexyBack* de
Justin Timberlake, porque un quipu se puede enrollar, y `bye-bye-bye` recuerda
*Bye Bye Bye* de NSYNC, porque una despedida debería ser fácil de recordar.

### El primer benchmark encuentra brevedad, todavía no superioridad

Un benchmark preliminar pidió a vanilla, Caveman y Dove resumir seis cuentos
del dominio público en exactamente tres párrafos. El mismo runtime de Codex
basado en GPT-6 redactó todas las condiciones; el modelo servido exacto y el
esfuerzo no estaban expuestos. Los cuerpos se contaron con `tiktoken` 0.14.0 y
`o200k_base`, por lo que las cifras son un proxy consistente, no telemetría de
tokens facturados.

| Condición | Español | Inglés | Total |
| --- | ---: | ---: | ---: |
| Vanilla | 383 | 298 | 681 |
| Caveman | 314 | 241 | 555 |
| Dove | 303 | 248 | 551 |

Dove usó 19 % menos tokens que vanilla y 0,7 % menos que Caveman en total.
Caveman fue más corto en inglés; Dove fue más corto en español. Seis
borradores condicionados por estilo en una sola sesión no demuestran calidad
general, pero justifican una evaluación controlada con ejecuciones
independientes. Los prompts, fuentes, limitaciones y resultados completos están
en el [registro del benchmark](references/cadencia-dove-token-benchmark.md).

Una segunda corrida usó Sonnet con esfuerzo alto, conteo real de tokens y un
juez. Caveman escribió el texto visible más corto, 46 % menos que vanilla en
resúmenes, contra 24 % de la Cadencia completa y 31 % de la mini. La calidad casi
no se movió: todos los resúmenes conservaron eventos, causas y final, y la
fidelidad quedó entre 1,42 y 1,75 de 2. DeLaCase activado por defecto hizo que
la mini razonara mucho más, así que su salida total superó a vanilla; con
DeLaCase apagado quedó por debajo. La
[segunda corrida](references/cadencia-dove-token-benchmark.md#second-run-sonnet-at-high-effort-five-conditions-with-a-quality-check)
detalla sus límites, entre ellos doce resúmenes por condición y un solo juez.

Ninguna corrida puso un control negativo junto a su resultado: vanilla es una
línea base, no un control hecho para fallar o quedarse plano.
[Experiments](rules/experiments.md) pide uno antes de que un indicador cuente
como medición, así que la próxima corrida debería llevarlo.

### Las skills le dan nombre al trabajo recurrente

Cada skill es una operación, y su archivo enlazado guarda los detalles.

| Cuándo | Skill | Qué hace |
| --- | --- | --- |
| `hey dove`, `yo dove`, `hi dove`, `sup dove`, `hola`, `catch me up`, `what remains?`, `where did we leave off?`, `¿en qué quedamos?` o `¿qué falta?` | [yo-yo-yo](.agents/skills/yo-yo-yo/SKILL.md) | Sincroniza la rama, reconstruye el contexto y nombra un siguiente paso. |
| `what are our options?`, `where do we go from here?`, `what can we do next?`, `now what?`, `¿qué opciones tenemos?`, `¿qué hacemos ahora?` o `¿y ahora qué?` | [gimme-gimme-gimme](.agents/skills/gimme-gimme-gimme/SKILL.md) | Presenta hasta tres caminos distintos y concretos; `next-episode` deriva aquí cuando no hay un siguiente paso nombrado; los bloqueos van a `say-no-go`. |
| Pide la voz conversacional de Dove o Cadencia Dove | [cadencia-dove](.agents/skills/cadencia-dove/SKILL.md) | Aplica el estilo y enmarcado de opciones sin necesitar al agente Dove. |
| Pide el estilo corto de Dove o gastar menos tokens | [cadencia-dove-mini](.agents/skills/cadencia-dove-mini/SKILL.md) | Una Cadencia Dove compacta, sin links. `npx skills add cangrejometralleta/dove-canon --skill cadencia-dove-mini` la instala sola. |
| `next`, `go`, `vamos`, `sigues`, `let's go`, `come on`, `sigue`, `continue`, `go on`, `go ahead`, `carry on`, `proceed`, `do the next step`, `do it`, `siguiente`, `adelante`, `hazlo` u opción elegida | [next-episode](.agents/skills/next-episode/SKILL.md) | Da un paso recomendado, lo verifica y nombra el siguiente; si no hay uno nombrado, deriva a `gimme-gimme-gimme` y espera tu elección. |
| `sexy back`, `back on track`, `vuelve al origen`, `volvamos al tema original`, `retoma el hilo` o volver a donde empezó la conversación | [sexy-back](.agents/skills/sexy-back/SKILL.md) | Enrolla la digresión, conserva lo pendiente y retoma el propósito original. |
| `explain`, `ELI5`, `explain me like I'm five`, `explain it simply`, `break it down`, `I don't get it`, `explícamelo simple`, `paso a paso`, `no entiendo` o pedir una explicación más simple | [eli5](.agents/skills/eli5/SKILL.md) | Explica en tres a cinco pasos, uno por turno; `next` y `back` avanzan o retroceden un paso. |
| Una edición o decisión durable; `save progress`, `record where we are`, `guarda el progreso` o `anota dónde vamos` | [remember-the-day](.agents/skills/remember-the-day/SKILL.md) | Guarda el hilo en `.handoff.md` durante el trabajo. |
| `til`, `TIL`, `what did we learn today?`, `what did we figure out?` o pedir un resumen de la sesión | [til](.agents/skills/til/SKILL.md) | Resume la sesión desde el último recap TIL o YoYoYo, en tres actos breves. |
| `move this thread to another repo` o `carry this work over` | [bye-bye-bye](.agents/skills/bye-bye-bye/references/transfer.md) | Entrega un `.handoff.md` listo para copiar; no hace falta la ruta de destino. |
| Cambia el código o un requisito cambia la forma de una app | [like-to-move-it](.agents/skills/like-to-move-it/SKILL.md) | Aplica las rules de código (`dev`) y lee el flujo de diseño si el requisito cambia la forma de la app. |
| `qa`, probar una API contra su spec o correr smoke y fuzzy testing | [cat-and-mouse](.agents/skills/cat-and-mouse/SKILL.md) | Verifica un contrato o spec OpenAPI desde fuera (ciclo `qa` + `dev`) con IDs encadenados, fuzzing con semilla y preguntas en lenguaje llano. |
| `free your mind`, `delega a Gemini` o `que lo razone Gemini` | [free-your-mind](.agents/skills/free-your-mind/SKILL.md) | Delega el razonamiento de una tarea de código a tu sesión web de Gemini y aplica los archivos devueltos sin que el cliente los lea. |
| `I'm stuck`, `what's blocking us?`, `how do we get unstuck?`, `this isn't working`, `estoy atascado`, `no avanzamos` o razonamiento repetido | [say-no-go](.agents/skills/say-no-go/SKILL.md) | Detiene el trabajo bloqueado o los ciclos repetidos, nombra lo que falta y para sin agregar un «pero». |
| Un cambio empieza a crecer | [2-become-1](.agents/skills/2-become-1/SKILL.md) | Revisa si una sola intención aún sostiene el cambio. |
| Pedir las stories pendientes | [long-story-short](.agents/skills/long-story-short/SKILL.md) | Ordena las stories por lo que esperan y destila la que elijas. |
| Pedir una revisión rápida de tareas | [stories-mini](.agents/skills/stories-mini/SKILL.md) | Revisa las historias y otras fuentes del proyecto, y ordena el trabajo por prioridad y complejidad. |
| Organizar cambios en commits por feature, separar el trabajo en commits o commitear y pushear | [push-it](.agents/skills/push-it/SKILL.md) | Agrupa y valida cada feature, la commitea y luego pushea una vez al upstream configurado en cualquier rama, sin confirmación adicional si Git lo acepta, y luego hace deploy o publica con el mecanismo que el proyecto ya tiene configurado (p. ej. GitHub pages); avisa el destino y el resultado del deploy como advertencias. |
| `bye dove`, `chao dove`, `I'm done for now`, `let's wrap up`, `hasta aquí por hoy`, `lo dejamos aquí` o pedir un handoff | [bye-bye-bye](.agents/skills/bye-bye-bye/SKILL.md) | Expande el checkpoint, termina con un resumen TIL de tres actos y se detiene. |
| Un secreto pudo entrar al historial, como una API key commiteada por error, o hay que quitar la marca de un vendor | [dirrty](.agents/skills/dirrty/SKILL.md) | Detecta, confirma y purga un valor exacto de archivos e historial; también quita la autoría de vendors como último recurso. |

Las skills de apoyo dan forma al trabajo mientras ocurre:
[cadencia-dove](.agents/skills/cadencia-dove/SKILL.md) para conversar,
[like-to-move-it](.agents/skills/like-to-move-it/SKILL.md) para código (`dev`) y diseño guiado por requisitos, y
[cat-and-mouse](.agents/skills/cat-and-mouse/SKILL.md) para QA de contrato y fuzzing.

El [Diagrama de Sesión](patterns/the-lever-and-the-tape.md) conecta estas
operaciones. Un pedido nuevo con su propia intención inicia su propio trabajo.
Abrir una sesión nombra el siguiente paso; publicar y cerrar necesitan cada
uno su propio pedido.

### Instalar Dove

Elige el Canon completo si quieres el agente Dove, sus skills y las reglas,
valores y patrones a los que apuntan. Elige la mini skill si solo quieres la
voz conversacional breve de Dove en un proyecto existente.

#### CLI instalador: `@joacorandom/dove`

Conecta el Canon completo (`vendor/dove-canon` + symlinks) o instala solo
`cadencia-dove-mini` de forma interactiva desde la terminal:

```sh
npx @joacorandom/dove init
npx @joacorandom/dove status
npx @joacorandom/dove check .
npx @joacorandom/dove check "the person guides the machine"
```

Directo desde GitHub o en local con [build.sh](cli/build.sh) y [run.sh](cli/run.sh):

```sh
npx github:cangrejometralleta/dove-canon init
./cli/build.sh && ./cli/run.sh --help
```

Los comandos contextuales aceptan una cadena, archivo o directorio: `check`, `dirrty`, `stories`, `growth`, `handoff` (alias `yo`, `hey`, `hi` y `sup`), `join` y `push`.

#### Canon completo: clone o submodule

Clona el repositorio:

```sh
git clone https://github.com/cangrejometralleta/dove-canon.git
```

O agrégalo a un proyecto existente como submodule:

```sh
git submodule add https://github.com/cangrejometralleta/dove-canon.git vendor/dove-canon
```

Después enlaza el agente y las skills compartidas en las carpetas que el
cliente descubre. Desde la raíz del proyecto, para Claude code:

```sh
mkdir -p .claude
ln -s ../vendor/dove-canon/.agents/agents .claude/agents
ln -s ../vendor/dove-canon/.agents/skills .claude/skills
```

Para Codex, enlaza el directorio del agente:

```sh
mkdir -p .codex
ln -s ../vendor/dove-canon/.agents/agents .codex/agents
```

Si clonaste el Canon directamente en la raíz del proyecto en vez de `vendor/`,
usa `../.agents/agents` y `../.agents/skills` como destinos. Los enlaces del
propio repositorio (`.claude/agents`, `.claude/skills` y `.codex/agents`)
muestran esa estructura. Mantén el checkout: sus links relativos permiten que
el agente y las skills lean `AGENTS.md`, `RULES.md`, `VALUES.md` y `PATTERNS.md`.

Actualiza un submodule con:

```sh
git submodule update --remote vendor/dove-canon
```

#### Mini skill: instalar con `npx`

Para agregar solo la voz breve y portable a un proyecto:

```sh
npx skills add cangrejometralleta/dove-canon --skill cadencia-dove-mini
```

La mini es autocontenida: no instala el agente Dove ni el resto del Canon. Para
fijar un release publicado, agrega su tag, por ejemplo:

```sh
npx skills add cangrejometralleta/dove-canon#v2.2.0 --skill cadencia-dove-mini
```

`npx skills add` también puede instalar el resto de las skills, pero no instala
el agente ni los archivos del Canon a los que apuntan sus links relativos. Usa
clone o submodule si necesitas el sistema completo.

#### Publicar el paquete npm

El paquete se publica como `@joacorandom/dove` en el registro público de npm.
Autentícate con `npm login` o `NODE_AUTH_TOKEN`, sube `package.json` a una
nueva versión y ejecuta:

```sh
npm run publish -- --dry-run
npm run publish
```

La publicación se limita a `main` y exige un árbol de trabajo limpio.

### La experiencia se gana un lugar en el Canon

Tres etapas llevan un pedazo de vida al canon, y solo la tercera se queda.

```mermaid
flowchart LR
    CHAOS["chaos/<br/>la vida en bruto<br/>privado, nunca commiteado"]
    STORY["STORY.md<br/>sin la persona<br/>público, aún no canon"]
    CANON["VALUES · RULES · PATTERNS<br/>lo que sobrevivió<br/>el canon"]
    CHAOS -- "Quitar la Persona" --> STORY -- "Quitar la Historia" --> CANON
```

- Una creencia va a values, una regla que un agente puede correr va a rules, una raíz va a patterns.
- Una story espera evidencia, trabajo aún en movimiento o una decisión: BLOCKED.
- Alrededor de nueve historias activas, revisa la lista y destila las que estén listas.
- `chaos/` tiene su propio `.gitignore`, y solo su ejemplo se publica.
- En un proyecto de código, una decisión aterriza en `docs/`, una regla en código sostenido por un test, una promesa en el contrato de la API.

Un stories vacío significa que el canon está al día.
[long-story-short](.agents/skills/long-story-short/SKILL.md) las ordena, una
por turno.

### Los agentes necesitan autoridad explícita

Un agente necesita una sociedad: autoridad explícita, señales independientes,
el derecho a detenerse y un humano a quien escalar.
[Coercion](rules/coercion.md) guarda las reglas. Nadie inventa permiso, nadie
toma represalias, y la presión no puede hacer parecer necesario un daño.

[Cat and Mouse](rules/cat-and-mouse.md) aplica la misma sociedad a una
construcción. `dev` entrega un cambio y `qa` intenta romperlo desde el
contrato que vive fuera del código. Ninguno modifica el contrato por sí solo, y
cualquier desacuerdo, o cualquier propuesta que relaje una garantía, va a la
persona.

## El Nombre

**Dove** es el agente; el **Canon** es el cuerpo compartido de valores, reglas y
patrones que sigue. Juntos nombran este proyecto. El slug del repositorio es
`dove-canon`.

El nombre anterior, OneTwoThree, nació de *The Magic Number*, de De La Soul.
Su historia permanece en el [Mapa de procedencia](stories/provenance-map.md),
y el resto de la historia vive en la [Presentación](docs/presentation.es.md).

## Licencia

[MIT](LICENSE). Código y texto por igual — úsalo, adáptalo, compártelo, solo mantén el aviso de copyright.
