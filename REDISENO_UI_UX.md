# Prompt maestro: diseño y rediseño UI/UX de una plataforma de gestión de artes marciales

## 1. Rol y objetivo

Actúa como un **Senior UI/UX Designer, Product Designer y Frontend Architect** especializado en el desarrollo de plataformas SaaS profesionales.

Tu tarea consiste en analizar y rediseñar visualmente la plataforma existente, tomando como principal referencia de diseño y experiencia de usuario a:

**https://digitaldojo.es**

El objetivo es implementar una interfaz moderna, minimalista, elegante, profesional y altamente funcional, inspirada en la composición visual, jerarquía, distribución de contenidos y experiencia de usuario de DigitalDojo.

> **IMPORTANTE:** No debes copiar literalmente su identidad visual, logotipo, textos, imágenes ni elementos de marca. Debes utilizar sus principios de diseño como referencia y adaptarlos a la identidad visual de nuestro proyecto.

El resultado debe transmitir la calidad de un producto SaaS comercial, comparable con plataformas profesionales de gestión empresarial.

No quiero una interfaz genérica de administración ni una plantilla prediseñada. Quiero un producto visualmente coherente, con personalidad propia y una experiencia de usuario cuidadosamente diseñada.

---

## 2. Fase inicial: análisis de la identidad visual existente

Antes de modificar cualquier archivo o escribir código, analiza exhaustivamente el proyecto actual.

Debes identificar:

- La estructura actual del proyecto.
- Las tecnologías utilizadas.
- Los componentes existentes.
- Las páginas y rutas disponibles.
- Los estilos CSS o sistemas de diseño existentes.
- La tipografía utilizada.
- La paleta de colores.
- Los colores principales y secundarios.
- Los colores utilizados para botones, enlaces y elementos interactivos.
- Los fondos, bordes, sombras y estados visuales.
- Los recursos gráficos y logotipos disponibles.

### 2.1. Respeto por la identidad visual

La nueva interfaz debe conservar la identidad visual de la página existente.

- No impongas una paleta de colores completamente nueva sin antes analizar la que ya existe.
- Si el proyecto cuenta con una identidad visual definida, utiliza sus colores como base para construir todo el sistema de diseño.
- Si la paleta existente es limitada, puedes complementarla con colores neutros y tonalidades secundarias que mantengan coherencia con la marca.
- Si no existe una identidad visual definida, propón una paleta profesional adecuada para una plataforma de gestión de artes marciales.

### 2.2. Sistema de colores

Define un sistema de variables de diseño reutilizables. Como mínimo, contempla:

| Token | Uso |
|---|---|
| `Primary` | Color principal de marca |
| `Primary Hover` | Estado hover del color principal |
| `Secondary` | Color secundario |
| `Accent` | Color de acento |
| `Background` | Fondo general |
| `Surface` | Fondo de tarjetas y paneles |
| `Surface Secondary` | Fondos secundarios |
| `Text Primary` | Texto principal |
| `Text Secondary` | Texto complementario |
| `Border` | Bordes y separadores |
| `Success` | Estados exitosos |
| `Warning` | Advertencias |
| `Danger` | Errores y acciones destructivas |
| `Info` | Información general |

- Los colores semánticos deben ser fácilmente distinguibles y accesibles.
- No utilices el color principal indiscriminadamente. Reserva su uso para acciones importantes, navegación activa y elementos que deban destacar.

### 2.3. Tipografía

Utiliza una tipografía sans-serif moderna y profesional. Prioriza:

- Excelente legibilidad.
- Diferencias claras entre títulos y textos secundarios.
- Jerarquía tipográfica consistente.
- Tamaños adecuados para escritorio y móvil.
- Pesos tipográficos bien definidos.

Evita utilizar demasiadas tipografías diferentes.

---

## 3. Dirección artística y principios generales

### Minimalismo funcional

Cada elemento debe tener una finalidad. Evita:

- Decoraciones innecesarias.
- Exceso de colores.
- Sombras demasiado pronunciadas.
- Bordes excesivos.
- Elementos visuales que distraigan.
- Interfaces saturadas de información.

### Jerarquía visual

El usuario debe identificar rápidamente:

1. Dónde se encuentra.
2. Qué información está consultando.
3. Qué acciones puede realizar.
4. Qué información requiere atención.

### Espaciado

- Utiliza un sistema de espaciado consistente.
- Las secciones deben contar con suficiente espacio para respirar.
- No comprimas elementos innecesariamente.

### Componentes

Utiliza:

- Bordes ligeramente redondeados.
- Tarjetas con superficies diferenciadas.
- Sombras suaves y discretas.
- Iconografía lineal y minimalista.
- Botones claros y consistentes.
- Transiciones suaves.
- Estados hover y focus bien definidos.

### Consistencia

Todos los módulos deben compartir el mismo lenguaje visual. Los botones, formularios, tablas, tarjetas, menús, ventanas modales y notificaciones deben formar parte de un único sistema de diseño.

---

## 4. Landing page: página principal

La página principal debe funcionar como una landing page comercial de un producto SaaS. Su objetivo es comunicar rápidamente qué ofrece la plataforma, cuáles son sus beneficios y por qué una academia debería utilizarla.

Toma como referencia la estructura de DigitalDojo.

### 4.1. Barra de navegación

Implementa una barra superior minimalista.

**Composición:**

- Logotipo a la izquierda.
- Navegación principal.
- Acceso a las funcionalidades.
- Información sobre el producto.
- Selector de tema claro/oscuro, si corresponde.
- Botón de iniciar sesión.
- Botón principal de registro o acceso.

**Características:**

- Altura equilibrada.
- Fondo limpio.
- Buena separación entre elementos.
- Posibilidad de mantenerla fija durante el desplazamiento.
- Menú responsive para dispositivos móviles.

### 4.2. Hero section

Es la sección visual más importante de la landing page. Utiliza una composición de dos columnas.

**Columna izquierda:**

- Título principal grande y contundente.
- Descripción breve del producto.
- Propuesta de valor.
- Botón principal de acción.
- Botón secundario para conocer la plataforma.
- Información complementaria.

**Columna derecha:**

- Representación visual del dashboard.
- Capturas reales de la aplicación.
- Tarjetas flotantes con información.
- Elementos que transmitan que se trata de un software funcional.

La representación del producto debe ser protagonista. **No utilices imágenes genéricas de artes marciales como sustituto de una demostración visual del software.**

### 4.3. Presentación de funcionalidades

Implementa una sección que explique los principales beneficios del sistema, utilizando tarjetas o bloques visuales.

Cada bloque debe contener:

- Icono.
- Título.
- Descripción.
- Representación visual cuando aporte valor.

Funcionalidades a destacar:

- Gestión de alumnos.
- Control de asistencia.
- Gestión de cuotas.
- Seguimiento de graduaciones.
- Comunicación interna.
- Administración de instructores.
- Gestión de clases.
- Turnos y reservas.

Las tarjetas deben tener un diseño uniforme, pero permitir diferentes composiciones cuando el contenido lo requiera.

### 4.4. Secciones de funcionalidades detalladas

No concentres todas las funcionalidades en una sola cuadrícula. Crea secciones independientes que expliquen las características más importantes.

Alterna la composición:

- Texto a la izquierda y captura del sistema a la derecha.
- Captura a la izquierda y texto a la derecha.

Cada sección debe tener:

- Título.
- Subtítulo.
- Descripción.
- Lista de beneficios.
- Captura o representación del módulo correspondiente.

Las imágenes deben parecer capturas de una aplicación real y mantener coherencia con el dashboard.

### 4.5. Experiencia móvil

Presenta cómo funciona la plataforma desde un teléfono, utilizando mockups de dispositivos móviles que muestren:

- Próximas clases.
- Estado de cuotas.
- Historial de asistencia.
- Información personal.
- Graduaciones.

El objetivo es demostrar que los alumnos y maestros pueden utilizar el sistema sin depender de una computadora.

### 4.6. Demo interactiva

Implementa una sección de demostración visual de la plataforma que permita alternar entre tres perfiles:

- Administrador.
- Maestro.
- Alumno.

Al seleccionar un perfil, debe cambiar la representación visual del dashboard para mostrar las funcionalidades correspondientes.

- La demo debe ser interactiva, no una imagen estática.
- Si todavía no existe una demo funcional, puedes utilizar datos ficticios **claramente identificados como demostración**.

### 4.7. Testimonios y confianza

- Si existen testimonios reales, implementa una sección que los presente.
- **No inventes opiniones, nombres de academias ni estadísticas.**
- Si todavía no existen testimonios, puedes reemplazar esta sección por una presentación de beneficios, seguridad y confiabilidad.

### 4.8. Planes y precios

Si el proyecto dispone de planes comerciales, presenta sus características mediante tarjetas de precios. Cada tarjeta debe mostrar:

- Nombre del plan.
- Precio.
- Características incluidas.
- Limitaciones, si existen.
- Botón de contratación.

**No inventes precios ni condiciones comerciales.**

### 4.9. Preguntas frecuentes

Implementa un acordeón interactivo con preguntas frecuentes que permita expandir y contraer cada respuesta.

### 4.10. Footer

Incluye:

- Logotipo.
- Descripción breve.
- Navegación.
- Enlaces de acceso.
- Información de contacto.
- Redes sociales, si existen.
- Información legal.

---

## 5. Dashboard: panel de administración

El dashboard es una de las partes más importantes del proyecto. Su diseño debe inspirarse en la estructura de DigitalDojo y ser moderno, claro, profesional y estar optimizado para el trabajo cotidiano.

La interfaz debe organizarse en tres zonas principales:

1. Sidebar.
2. Topbar.
3. Área principal de contenido.

### 5.1. Sidebar (menú lateral)

Implementa una barra lateral de navegación persistente que incluya:

- Logotipo de la plataforma.
- Nombre de la academia o recinto.
- Opciones de navegación.
- Iconos lineales.
- Indicador visual de la sección activa.
- Acceso al perfil.
- Opción de cerrar sesión.

La barra debe tener un ancho equilibrado y no ocupar demasiado espacio. El menú debe permitir identificar rápidamente cada sección.

Debe admitir diferentes estados:

- Expandido.
- Contraído.
- Adaptado a dispositivos móviles (en móvil, debe transformarse en un menú desplegable o *drawer*).

### 5.2. Topbar (barra superior)

Debe incluir:

- Título de la sección actual.
- Breadcrumbs cuando sean necesarios.
- Buscador global, si resulta útil.
- Notificaciones.
- Avatar del usuario.
- Nombre del usuario.
- Menú de configuración y perfil.

La barra debe ser discreta y mantener una alineación consistente.

### 5.3. Dashboard principal

El contenido inicial debe priorizar la información relevante.

#### Encabezado

- Saludo al usuario.
- Nombre del recinto.
- Fecha actual.
- Descripción contextual.
- Acciones rápidas.

#### Tarjetas KPI

Utiliza tarjetas para mostrar información importante. Ejemplos:

- Total de alumnos.
- Alumnos activos.
- Asistencias del día.
- Cuotas pendientes.
- Ingresos del mes.
- Clases programadas.

Cada tarjeta debe contener:

- Etiqueta.
- Número principal.
- Icono.
- Información secundaria.
- Variación o comparación temporal **cuando existan datos reales**.

**No inventes métricas ni porcentajes.**

#### Actividad reciente

Implementa una sección con los últimos movimientos relevantes:

- Nuevos alumnos.
- Pagos registrados.
- Asistencias.
- Cambios de graduación.
- Comunicados publicados.

#### Clases del día

Muestra un listado de las próximas clases. Cada elemento debe mostrar:

- Nombre de la clase.
- Horario.
- Instructor.
- Cantidad de alumnos.
- Estado de la clase.

#### Alertas y tareas pendientes

Destaca las situaciones que requieren atención:

- Cuotas vencidas.
- Alumnos sin registrar.
- Clases pendientes de asistencia.
- Solicitudes de graduación.
- Comunicados pendientes de publicación.

Las alertas deben ser visualmente distinguibles sin saturar la interfaz.

---

## 6. Diseño de los módulos internos

Todos los módulos deben seguir el mismo sistema visual.

### 6.1. Gestión de alumnos

La página de alumnos debe incluir:

- Encabezado.
- Botón para registrar un alumno.
- Buscador.
- Filtros.
- Tabla o listado.
- Paginación.

Cada alumno debe mostrar:

- Fotografía.
- Nombre completo.
- Cinturón actual.
- Estado de cuota.
- Estado de actividad.
- Última asistencia.
- Acciones disponibles.

Al seleccionar un alumno, debe abrirse su perfil completo.

#### Perfil individual

Organiza la información mediante pestañas:

- Información personal.
- Asistencias.
- Pagos.
- Graduaciones.
- Historial.
- Información adicional.

El perfil debe presentar una fotografía destacada y los datos principales.

### 6.2. Control de asistencia

**Este módulo requiere especial atención.** Debe permitir al instructor pasar lista de manera rápida.

Características:

- Selección de clase.
- Horario.
- Listado de alumnos.
- Fotografía de cada alumno.
- Nombre debajo de la fotografía.
- Indicador de presente o ausente.
- Registro mediante interacción visual.
- Confirmación de cambios.
- Historial de clases anteriores.

#### Interfaz de asistencia

- La fotografía debe funcionar como un elemento interactivo: **al hacer clic sobre ella, se marca la asistencia**.
- Utiliza un **borde verde** para indicar *presente*.
- Utiliza un **estado neutro** para indicar *pendiente* o *ausente*.
- Los estados deben ser fácilmente reconocibles.
- Debe existir una sección de clases anteriores que permita recuperar o corregir registros de asistencia según los permisos correspondientes.
- La experiencia debe estar especialmente optimizada para tablets y teléfonos.

### 6.3. Gestión de cuotas y pagos

Diseña un módulo financiero claro que incluya:

- Estado de cuotas.
- Alumnos al día.
- Alumnos con deuda.
- Pagos registrados.
- Historial de transacciones.
- Fecha de vencimiento.
- Importe.
- Método de pago.
- Filtros por período.

Utiliza indicadores visuales para distinguir:

- Pagado.
- Pendiente.
- Vencido.
- Parcialmente pagado.

### 6.4. Graduaciones y cinturones

Este módulo debe contemplar la **estructura de graduaciones propia de Pakua**. Debe permitir:

- Consultar el cinturón actual.
- Visualizar el historial de graduaciones.
- Registrar cambios de graduación.
- Consultar fechas.
- Gestionar solicitudes de autorización.
- Mostrar el estado de cada solicitud.

- Las graduaciones que requieran autorización administrativa **no deben aplicarse automáticamente**.
- Utiliza una línea de tiempo visual para representar el progreso del alumno.

### 6.5. Comunicados y notificaciones

Diseña un módulo de comunicación interna que permita:

- Crear comunicados.
- Editar comunicados.
- Publicar anuncios.
- Seleccionar destinatarios.
- Segmentar por cinturón o graduación.
- Consultar publicaciones anteriores.

Los comunicados deben tener una presentación clara y diferenciada.

### 6.6. Mensajería interna

Implementa una interfaz de mensajería sencilla que incluya:

- Lista de conversaciones.
- Buscador.
- Fotografía del usuario.
- Nombre.
- Último mensaje.
- Fecha.
- Indicador de mensajes no leídos.
- Área de conversación.

Los permisos de comunicación deben respetar los roles del sistema.

### 6.7. Reservas de servicios

Implementa una sección para administrar turnos de **masajes y acupuntura**. Debe contemplar:

- Calendario.
- Disponibilidad.
- Horarios.
- Servicio solicitado.
- Alumno.
- Estado de la reserva.
- Confirmación y cancelación.

---

## 7. Experiencia según los roles

La interfaz debe adaptarse al rol del usuario. No todos los usuarios deben ver los mismos módulos ni disponer de las mismas acciones.

### Administrador

Debe tener acceso a:

- Dashboard general.
- Gestión completa de alumnos.
- Pagos y cuotas.
- Asistencias.
- Graduaciones.
- Gestión de maestros.
- Comunicados.
- Mensajería.
- Reservas.
- Configuración.
- Estadísticas.

### Maestro

Debe tener acceso a:

- Sus clases.
- Listado de alumnos.
- Registro de asistencia.
- Información de alumnos.
- Mensajería autorizada.
- Comunicados.
- Solicitudes de graduación.
- Funcionalidades correspondientes a un alumno.

No debe poder ejecutar acciones administrativas reservadas.

### Alumno

Debe tener acceso a:

- Perfil personal.
- Fotografía.
- Cinturón actual.
- Historial de graduaciones.
- Asistencias.
- Estado de cuota.
- Comunicados.
- Mensajería permitida.
- Reservas de servicios.

> **IMPORTANTE:** La ocultación de botones no constituye un mecanismo de seguridad. Los permisos deben validarse también en el backend.

---

## 8. Sistema de componentes reutilizables

Construye una biblioteca consistente de componentes. Como mínimo:

| | | | |
|---|---|---|---|
| `Button` | `IconButton` | `Input` | `Select` |
| `Checkbox` | `Radio` | `Modal` | `Dialog` |
| `Dropdown` | `Tooltip` | `Badge` | `Avatar` |
| `Card` | `StatCard` | `DataTable` | `Pagination` |
| `Tabs` | `Accordion` | `Sidebar` | `Topbar` |
| `Breadcrumb` | `Toast` | `Notification` | `Calendar` |
| `EmptyState` | `LoadingState` | `ConfirmationDialog` | |

Cada componente debe tener estados visuales definidos, por ejemplo:

- Default
- Hover
- Active
- Focus
- Disabled
- Loading
- Error

Evita duplicar componentes con diferentes estilos para cada módulo.

---

## 9. Responsive design

La plataforma debe estar optimizada para escritorios, notebooks, tablets y teléfonos móviles.

No basta con reducir el tamaño de los elementos: **debes adaptar la composición de cada pantalla**.

### Escritorio

- Sidebar persistente.
- Contenido organizado en columnas.
- Tablas completas.
- Tarjetas KPI en cuadrícula.

### Tablet

- Sidebar adaptable.
- Menor cantidad de columnas.
- Tablas con desplazamiento horizontal cuando sea necesario.
- Botones accesibles.

### Móvil

- Navegación simplificada.
- Sidebar convertido en drawer.
- Tarjetas apiladas.
- Formularios verticales.
- Acciones táctiles amplias.
- Información priorizada.
- Evitar desbordamientos horizontales.

La experiencia móvil debe ser funcional, no simplemente una versión reducida del escritorio.

---

## 10. Microinteracciones y detalles visuales

Implementa interacciones sutiles y profesionales. Ejemplos:

- Transiciones suaves al cambiar de sección.
- Hover en tarjetas y botones.
- Feedback inmediato al registrar una asistencia.
- Animación discreta en notificaciones.
- Apertura y cierre de modales.
- Indicadores de carga.
- Confirmaciones visuales.
- Estados vacíos bien diseñados.

Evita animaciones excesivas. El objetivo es transmitir fluidez y calidad, no convertir la plataforma en una demostración de efectos visuales.

---

## 11. Modo claro y modo oscuro

Si el proyecto dispone de ambos temas, implementa un sistema de diseño que permita alternarlos. Ambos deben mantener:

- La misma identidad visual.
- Contraste adecuado.
- Jerarquía tipográfica.
- Estados semánticos.
- Legibilidad.

- La selección del usuario debe mantenerse entre sesiones.
- No implementes el modo oscuro simplemente invirtiendo los colores del modo claro. Define superficies, bordes y contrastes específicos para cada tema.

---

## 12. Requisitos técnicos y restricciones

Antes de implementar:

1. Inspecciona el código existente.
2. Identifica los componentes reutilizables.
3. Comprueba qué funcionalidades ya existen.
4. Determina qué partes necesitan rediseño.
5. Evita modificar innecesariamente la arquitectura.

Reglas:

- Respeta las tecnologías y convenciones actuales del proyecto.
- Si se utiliza React, prioriza componentes modulares y reutilizables.
- Si existe un backend implementado, no alteres sus contratos sin necesidad.
- **No reemplaces datos reales por datos ficticios.**
- **No elimines funcionalidades existentes durante el rediseño.**
- **No rompas rutas, autenticación, permisos ni operaciones CRUD.**
- No construyas botones decorativos que no realicen ninguna acción.
- No introduzcas dependencias innecesarias.
- Utiliza iconografía consistente, preferentemente **Lucide**.
- Centraliza los tokens de diseño mediante variables CSS o el sistema de estilos existente.
- Evita estilos inline repetidos y valores arbitrarios.

---

## 13. Calidad y criterios de aceptación

### Visuales

- [ ] Identidad visual coherente.
- [ ] Diseño profesional.
- [ ] Jerarquía clara.
- [ ] Espaciado consistente.
- [ ] Tipografía legible.
- [ ] Componentes uniformes.
- [ ] Ausencia de elementos visuales innecesarios.

### Funcionales

- [ ] Navegación operativa.
- [ ] Formularios funcionales.
- [ ] Modales operativos.
- [ ] Filtros funcionales.
- [ ] Acciones conectadas a la lógica correspondiente.
- [ ] Permisos respetados.
- [ ] Estados de carga, error y éxito.

### Responsive

- [ ] Correcta visualización en escritorio.
- [ ] Correcta visualización en tablet.
- [ ] Correcta visualización en móvil.
- [ ] Sin desbordamientos horizontales injustificados.

### Mantenimiento

- [ ] Componentes reutilizables.
- [ ] Código organizado.
- [ ] Sin duplicación innecesaria.
- [ ] Sin errores de consola.
- [ ] Sin funcionalidades existentes rotas.

---

## 14. Metodología de implementación

No intentes modificar toda la plataforma de una sola vez sin analizar el resultado. Trabaja en las siguientes etapas:

| Etapa | Nombre | Descripción |
|---|---|---|
| 1 | **Auditoría** | Analiza el proyecto, su estructura, identidad visual y funcionalidades existentes. |
| 2 | **Design System** | Define paleta de colores, tipografías, espaciados, bordes, sombras, componentes y variables globales. |
| 3 | **Landing Page** | Implementa la página principal con todas las secciones definidas. |
| 4 | **Estructura del Dashboard** | Implementa sidebar, topbar, navegación y composición general. |
| 5 | **Módulos** | Rediseña cada módulo manteniendo su funcionalidad. |
| 6 | **Roles** | Adapta la interfaz a administrador, maestro y alumno. |
| 7 | **Responsive** | Optimiza todas las páginas para dispositivos móviles y tablets. |
| 8 | **Testing y refinamiento** | Comprueba las interacciones, corrige errores visuales y funcionales y verifica la consistencia general. |

**Después de cada etapa, revisa el resultado antes de continuar.**

---

## 15. Resultado esperado

Quiero que el producto final tenga la calidad visual y experiencia de usuario de un SaaS comercial moderno.

La referencia principal es DigitalDojo, especialmente:

- Su composición de landing page.
- La distribución de sus secciones.
- La presentación visual de funcionalidades.
- Su jerarquía tipográfica.
- El uso de espacios en blanco.
- La estructura del dashboard.
- La organización mediante sidebar.
- Las tarjetas de indicadores.
- La claridad de sus listados.
- La diferenciación de experiencias según roles.

Sin embargo, el producto final debe conservar y potenciar la identidad visual de nuestra propia plataforma.

La prioridad es conseguir un diseño atractivo, coherente, profesional y funcional. No quiero únicamente una actualización estética: quiero una experiencia de producto completa.

---

## Instrucciones finales

1. **Antes de comenzar a programar**, presenta un breve informe de auditoría del proyecto y la propuesta de Design System.
2. Una vez definidos, procede con la implementación siguiendo las etapas indicadas.
3. **No inventes funcionalidades, datos, rutas ni integraciones que no existan.** Cuando una funcionalidad no esté implementada, identifica claramente qué falta y evita simular que funciona.

El resultado debe sentirse como una plataforma SaaS desarrollada profesionalmente para academias de artes marciales, no como un panel administrativo genérico.
