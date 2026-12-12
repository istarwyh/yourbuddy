/** Installs the YourBuddy brand and local first-use help in the Desktop workbench. */
window.__ModuleLoader__.load({
  id: 'dsh-yourbuddy-workbench-client',
  factory(require) {
    const { createElement: h, useRef } = require('react')
    const locale = 'yourbuddy-workbench'
    const messages = {
      en: {
        help: 'YourBuddy Help',
        close: 'Close',
        firstUse: 'Choose a local folder for your workspace. Start a session with Coding or Content creation.',
        connection: 'You can browse files and use the timer offline. Connect a model in Settings before sending a message.',
      },
      zh: {
        help: 'YourBuddy 帮助',
        close: '关闭',
        firstUse: '选择一个本地目录作为工作区，使用「编码」或「内容创作」预设新建会话。',
        connection: '断网时仍可浏览文件和使用番茄钟。发送消息前，请在设置中连接模型。',
      },
    }

    function Help({ t, wide }) {
      const dialog = useRef(null)
      return h('div', null,
        h('button', {
          type: 'button',
          'aria-label': t('help'),
          title: t('help'),
          onClick: () => dialog.current.showModal(),
        }, wide ? t('help') : '?'),
        h('dialog', { ref: dialog, 'aria-label': t('help') },
          h('h2', null, t('help')),
          h('p', null, t('firstUse')),
          h('p', null, t('connection')),
          h('form', { method: 'dialog' }, h('button', { type: 'submit' }, t('close'))),
        ),
      )
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(locale, messages), 'YourBuddy workbench locale')
        ctx.slots.inject('sidebar.brand.name', () => ctx.slots.register(
          { name: 'sidebar.brand.name' }, () => 'YourBuddy',
        ))
        ctx.slots.inject('sidebar.brand.mark', () => ctx.slots.register(
          { name: 'sidebar.brand.mark' },
          ({ size }) => h('img', { src: '__YOURBUDDY_ICON__', width: size, height: size, alt: '' }),
        ))
        ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register(
          { name: 'sidebar.footer.action', id: 'yourbuddy.help', order: 20, locale },
          Help,
        ))
      },
    }
  },
})
