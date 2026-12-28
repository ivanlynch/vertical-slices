import { defineConfig } from 'vitepress';

export default defineConfig({
  lang: 'es',
  title: 'Vertical slices',
  description: 'Una arquitectura para aplicaciones con interfaz, organizada por lo que el usuario hace. No depende de ningún framework.',
  base: '/vertical-slices/',
  cleanUrls: true,
  head: [['link', { rel: 'icon', type: 'image/svg+xml', href: '/vertical-slices/logo.svg' }]],
  themeConfig: {
    logo: '/logo.svg',
    nav: [
      { text: 'Introducción', link: '/introduccion' },
      { text: 'Reglas', link: '/reglas' },
      { text: 'Ejemplos', link: '/ejemplos' },
    ],
    sidebar: [
      { text: 'Introducción', link: '/introduccion' },
      { text: 'Empezar', link: '/empezar' },
      { text: 'Reglas', link: '/reglas' },
      { text: 'Ejemplos', link: '/ejemplos' },
    ],
    socialLinks: [{ icon: 'github', link: 'https://github.com/ivanlynch/vertical-slices' }],
    outline: { level: [2, 3], label: 'En esta página' },
    docFooter: { prev: 'Anterior', next: 'Siguiente' },
    darkModeSwitchLabel: 'Tema',
    lightModeSwitchTitle: 'Usar tema claro',
    darkModeSwitchTitle: 'Usar tema oscuro',
    sidebarMenuLabel: 'Menú',
    returnToTopLabel: 'Volver arriba',
    skipToContentLabel: 'Ir al contenido',
    notFound: {
      title: 'Página no encontrada',
      quote: 'La dirección no existe o cambió de lugar.',
      linkText: 'Ir al inicio',
      linkLabel: 'Ir al inicio',
    },
    search: {
      provider: 'local',
      options: {
        translations: {
          button: { buttonText: 'Buscar', buttonAriaLabel: 'Buscar' },
          modal: {
            displayDetails: 'Mostrar detalles',
            resetButtonTitle: 'Borrar búsqueda',
            backButtonTitle: 'Cerrar',
            noResultsText: 'Sin resultados para',
            footer: { selectText: 'abrir', navigateText: 'moverse', closeText: 'cerrar' },
          },
        },
      },
    },
  },
});
