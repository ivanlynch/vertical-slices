import { defineConfig, type DefaultTheme } from 'vitepress';

const menu = (base: string, [introduccion, capas, empezar, reglas, ejemplos]: string[]): DefaultTheme.Config => ({
  nav: [
    { text: introduccion, link: `${base}/introduccion` },
    { text: capas, link: `${base}/capas` },
    { text: reglas, link: `${base}/reglas` },
    { text: ejemplos, link: `${base}/ejemplos` },
  ],
  sidebar: [
    { text: introduccion, link: `${base}/introduccion` },
    { text: capas, link: `${base}/capas` },
    { text: empezar, link: `${base}/empezar` },
    { text: reglas, link: `${base}/reglas` },
    { text: ejemplos, link: `${base}/ejemplos` },
  ],
});

export default defineConfig({
  title: 'Vertical slices',
  cleanUrls: true,
  head: [['link', { rel: 'icon', type: 'image/svg+xml', href: '/logo.svg' }]],
  locales: {
    root: {
      label: 'Español',
      lang: 'es',
      description: 'Una arquitectura para aplicaciones con interfaz, organizada por lo que el usuario hace. No depende de ningún framework.',
      themeConfig: {
        ...menu('', ['Introducción', 'Capas', 'Empezar', 'Reglas', 'Ejemplos']),
        nav: [
          { text: 'Arquitecturas comunes', link: '/arquitecturas/' },
          { text: 'Vertical slices', link: '/introduccion' },
        ],
        sidebar: [
          {
            text: 'Arquitecturas comunes',
            items: [
              { text: 'Comparación', link: '/arquitecturas/' },
              { text: 'Proyectos antiguos', link: '/arquitecturas/antiguos' },
              { text: 'Expo', link: '/arquitecturas/expo' },
              { text: 'Ignite', link: '/arquitecturas/ignite' },
              { text: 'bulletproof-react', link: '/arquitecturas/bulletproof-react' },
              { text: 'Feature-Sliced Design', link: '/arquitecturas/feature-sliced' },
            ],
          },
          {
            text: 'Vertical slices',
            items: [
              { text: 'Introducción', link: '/introduccion' },
              { text: 'Capas', link: '/capas' },
              { text: 'Empezar', link: '/empezar' },
              { text: 'Reglas', link: '/reglas' },
              { text: 'Ejemplos', link: '/ejemplos' },
            ],
          },
        ],
        outline: { level: [2, 3], label: 'En esta página' },
        docFooter: { prev: 'Anterior', next: 'Siguiente' },
        langMenuLabel: 'Cambiar idioma',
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
      },
    },
    en: {
      label: 'English',
      lang: 'en',
      description: 'An architecture for applications with a user interface, organized around what the user does. It does not depend on any framework.',
      themeConfig: {
        ...menu('/en', ['Introduction', 'Layers', 'Get started', 'Rules', 'Examples']),
        outline: { level: [2, 3], label: 'On this page' },
      },
    },
    pt: {
      label: 'Português',
      lang: 'pt-BR',
      description: 'Uma arquitetura para aplicações com interface, organizada pelo que o usuário faz. Não depende de nenhum framework.',
      themeConfig: {
        ...menu('/pt', ['Introdução', 'Camadas', 'Começar', 'Regras', 'Exemplos']),
        outline: { level: [2, 3], label: 'Nesta página' },
        docFooter: { prev: 'Anterior', next: 'Próxima' },
        langMenuLabel: 'Mudar idioma',
        darkModeSwitchLabel: 'Tema',
        lightModeSwitchTitle: 'Usar tema claro',
        darkModeSwitchTitle: 'Usar tema escuro',
        sidebarMenuLabel: 'Menu',
        returnToTopLabel: 'Voltar ao topo',
        skipToContentLabel: 'Ir para o conteúdo',
        notFound: {
          title: 'Página não encontrada',
          quote: 'O endereço não existe ou mudou de lugar.',
          linkText: 'Ir para o início',
          linkLabel: 'Ir para o início',
        },
      },
    },
  },
  themeConfig: {
    logo: '/logo.svg',
    socialLinks: [{ icon: 'github', link: 'https://github.com/ivanlynch/vertical-slices' }],
    search: {
      provider: 'local',
      options: {
        locales: {
          root: {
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
          pt: {
            translations: {
              button: { buttonText: 'Buscar', buttonAriaLabel: 'Buscar' },
              modal: {
                displayDetails: 'Mostrar detalhes',
                resetButtonTitle: 'Limpar busca',
                backButtonTitle: 'Fechar',
                noResultsText: 'Nenhum resultado para',
                footer: { selectText: 'abrir', navigateText: 'navegar', closeText: 'fechar' },
              },
            },
          },
        },
      },
    },
  },
});
