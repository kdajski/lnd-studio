# LND Studio

Plataforma en español para practicar Lenguajes de Marcas de 1.º de DAW. Permite escribir HTML y CSS, ver el resultado al instante y preparar exámenes con preguntas razonadas.

## Qué incluye

- 153 lecciones organizadas en siete unidades, con ejemplos, ejercicios y pistas.
- Laboratorio de HTML, CSS, JavaScript, Flexbox, Grid, modelo de caja y XPath.
- Ocho páginas de ejemplo editables con explicaciones por línea y descarga en ZIP.
- 60 preguntas de teoría, repaso de errores y simulacros cronometrados.
- Diccionario, apuntes, favoritos, objetivos diarios y progreso por cuenta.

## Prueba local

Usa Node.js 26. No necesitas instalar dependencias. Desde la raíz del proyecto ejecuta lo siguiente.

~~~sh
node compilar.cjs
node pruebas.cjs
node local.cjs
~~~

Abre [la aplicación local](http://127.0.0.1:8787/) y crea una cuenta de prueba. El servidor usa SQLite en memoria y pierde los datos al cerrarse. Pulsa Ctrl+C para detenerlo. Este entorno simula las operaciones usadas de D1 y solo sirve para desarrollo.

## Archivos

| Archivo | Función |
| --- | --- |
| acceso.html | Registro e inicio de sesión |
| estudio.html | Interfaz, temario, editor, tests y galería |
| servidor.js | Rutas del Worker, sesiones y persistencia en D1 |
| compilar.cjs | Combina las fuentes en LND-Worker.js |
| local.cjs | Servidor de desarrollo con SQLite temporal |
| pruebas.cjs | Comprobaciones de contenido, cuentas y guardado |

Vuelve a ejecutar el compilador después de editar las fuentes. El Worker generado se excluye de Git. Para conservar las referencias de progreso, añade lecciones y preguntas al final sin reordenar las anteriores.

## Publicación en Cloudflare

1. Compila el proyecto y ejecuta las pruebas.
2. Crea un Worker y una base de datos D1 en tu cuenta de Cloudflare.
3. En los ajustes del Worker añade una vinculación D1 con el nombre exacto **DB**.
4. Abre el editor del Worker, pega el contenido de LND-Worker.js y pulsa **Deploy**.
5. Abre el sitio. El Worker crea las tablas que falten en la primera petición.

La aplicación requiere el Worker para servir las páginas y gestionar las sesiones. El repositorio no incluye ninguna base de datos ni cuentas. El formulario permite contraseñas vacías. Si vas a usarlo con datos reales, configura una política de contraseñas adecuada antes de publicarlo.

## Actualizaciones automáticas

El flujo de GitHub Actions publica en el Worker existente lnd-studio al subir cambios a main. También admite ejecución manual desde Actions en main. Requiere dos secretos del repositorio.

- CLOUDFLARE_ACCOUNT_ID contiene el identificador de cuenta de Cloudflare.
- CLOUDFLARE_API_TOKEN permite leer la configuración y actualizar el Worker. Limita el permiso de edición de Workers al recurso necesario.

El flujo compila y prueba antes de publicar, exige la vinculación D1 llamada DB y conserva las vinculaciones existentes por tipo. Solo el paso de publicación recibe los secretos. Protege el acceso de escritura a main y revisa los cambios antes de fusionarlos.
