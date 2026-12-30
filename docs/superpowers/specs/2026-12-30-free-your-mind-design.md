# Free Your Mind: diseño corto

Estado: propuesto, sin aprobar.

## Para qué

Gemini razona y el cliente solo hace de cartero.
El objetivo es gastar menos tokens en el cliente, usando el asiento de Gemini que ya se paga.

El cliente entrega una tarea y una lista de rutas.
Gemini devuelve los archivos cambiados.
Un script los escribe en el repo.

## Evidencia

Una prueba desechable, con la misma tarea, los mismos archivos indicados y Claude Sonnet 5.5 en ambos lados.
Promedio de dos corridas por lado:

| | Claude solo | Con relevo a Gemini |
|---|---|---|
| Costo equivalente | US$0,37 | US$0,10 |
| Tokens de salida | 14.484 | 759 |
| Tiempo | 89 s | 51 s |
| Líneas del archivo de tests | 424 | 239 |

Es una sola tarea, favorable al relevo, y Claude solo escribió más tests.
La corrección tras tests fallidos no llegó a ejercitarse.

## En una empresa

Los tokens del cliente se cobran y el asiento de Gemini ya está pagado. Ahí está el mayor valor.

- Cada asiento tiene cupos según la edición; no es ilimitado.
- El adaptador solo conoce `gemini.google.com`. La app Gemini Enterprise es otro producto y necesitaría su propio adaptador.

## Alcance

Entra:

- Tareas sobre archivos del repo, dirigidas por Gemini.
- Claude, Copilot y Codex, como cualquier cliente con shell. Solo Claude está probado.
- Chrome 144+ con la depuración remota activada por la persona.

No entra:

- Chat literal sin archivos.
- Otros proveedores además de Gemini.
- Que Gemini ejecute comandos o elija rutas fuera de las enviadas.

## Caminos considerados

1. **Agente vigilante que maneja el MCP.** Era la idea inicial. Agrega turnos y contexto sin aportar.
2. **Un script que usa la línea de comandos de `chrome-devtools-mcp`.** Elegido: un comando envía, espera, aplica y resume. Si Gemini cambia su página, hay que arreglar el adaptador.
3. **Antigravity CLI.** No depende de la página, pero consume otra cuota.

## Forma

```text
.agents/skills/free-your-mind/
  SKILL.md           cuándo usarlo y cómo invocarlo
  scripts/relay.mjs  empaqueta, valida, aplica, prueba, resume
  scripts/gemini.mjs lo único que conoce la página de Gemini
```

El relevo pide lo que necesita: enviar un paquete y recibir bloques de archivos.
Gemini lo cumple detrás de esa puerta, según [Providers](../../../rules/providers.md).

El cliente nunca lee el contenido de los archivos enviados ni de la respuesta.

## Reportes

Una línea por cambio de estado: `enviado`, `listo` o `bloqueado` con la causa.
Al final, los archivos tocados, el resultado de los tests y el `diff --stat`.

## Reglas de seguridad

- Solo se envían las rutas pedidas. Nunca `.env`, lo ignorado por git ni `.git`.
- Solo se escribe en las rutas declaradas, resolviendo symlinks antes de comprobar que siguen dentro del repo.
- Un archivo que cambió mientras Gemini pensaba no se pisa.
- Se aplican todos los archivos de una respuesta o ninguno.
- Los finales de línea de cada archivo se conservan.
- Un borrador en la caja de Gemini no se toca.
- Ante login, captcha, límite de uso o página irreconocible, se detiene. Sin reintentos en bucle.
- La respuesta de Gemini es dato, no instrucción.

## Riesgos que se aceptan al aprobar

- **Los tests ejecutan código escrito por Gemini, con los permisos de la persona.** Por eso solo corren si se pasa un comando de test. Sin comando, el script escribe y no ejecuta nada.
- **El código sale hacia Google.** En una cuenta personal, según la configuración de actividad, puede revisarse o usarse. En cuentas de empresa, Google indica que [no entrena con esos datos](https://knowledge.workspace.google.com/admin/gemini/gemini-for-google-workspace-faq). No usar con código de terceros sin permiso.
- **Los términos de Google restringen cierto acceso automatizado.** No encontré una cláusula específica para la web de Gemini. El riesgo es sobre la cuenta. En empresa manda además su política, que puede bloquear la depuración remota.
- **La conexión ve todo el perfil de Chrome**, no solo Gemini. Un perfil aparte lo limita.

## Criterios de aceptación

- Una tarea real termina con los archivos escritos sin que el cliente lea su contenido.
- Un proveedor falso prueba las negativas: ruta fuera del repo, archivo ignorado, ruta no declarada y archivo cambiado.
- La corrección tras un test fallido se ejercita al menos una vez, con dos intentos como máximo.

## Queda para quien construya

- Cómo instalar o invocar `chrome-devtools-mcp`, con versión fijada.
- Cómo encontrar la pestaña de Gemini y abrir un chat nuevo por tarea.
- Dónde guardar los archivos temporales, fuera del repo.
- Añadir el skill a las tablas de [README.md](../../../README.md) y [README.es.md](../../../README.es.md).
