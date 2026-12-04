__d(function(g, r, i, a, m, e, d) {
  "use strict";
  Object.defineProperty(e, '__esModule', {
    value: !0
  }), Object.defineProperty(e, "default", {
    enumerable: !0,
    get: function() {
      return c
    }
  }), r(d[0]);
  var n = r(d[1]),
    t = r(d[2]),
    s = r(d[3]),
    o = r(d[4]);

  function c() {
    return (0, o.jsxs)(n.Tabs, {
      tabBar: n => (0, o.jsx)(t.BrandTabBar, {
        ...n
      }),
      screenOptions: {
        headerShown: !1,
        sceneStyle: {
          backgroundColor: s.colors.bg
        }
      },
      children: [(0, o.jsx)(n.Tabs.Screen, {
        name: "index",
        options: {
          title: '\u9996\u9875'
        }
      }), (0, o.jsx)(n.Tabs.Screen, {
        name: "map",
        options: {
          title: '\u5b88\u62a4\u5730\u56fe'
        }
      }), (0, o.jsx)(n.Tabs.Screen, {
        name: "learn",
        options: {
          title: '\u5b66\u4e60'
        }
      }), (0, o.jsx)(n.Tabs.Screen, {
        name: "profile",
        options: {
          title: '\u6211\u7684'
        }
      })]
    })
  }
}, 761, [12, 788, 787, 789, 6]);
__d(function(g, _r, _i, a, m, _e, d) {
  "use strict";

  function e(e) {
    return e && e.__esModule ? e : {
      default: e
    }
  }
  Object.defineProperty(_e, '__esModule', {
    value: !0
  }), _e.BrandTabBar = function({
    state: e,
    navigation: o
  }) {
    const h = (0, c.useSafeAreaInsets)(),
      x = (0, i.useRouter)(),
      y = e.routes[e.index]?.name,
      j = r => {
        const s = b.find(e => e.name === r),
          i = y === r;
        return (0, u.jsxs)(t.default, {
          onPress: () => {
            const t = e.routes.find(e => e.name === r),
              n = o.emit({
                type: 'tabPress',
                target: t?.key,
                canPreventDefault: !0
              });
            i || n.defaultPrevented || o.navigate(r)
          },
          style: p.tab,
          children: [(0, u.jsx)(l.Ionicons, {
            name: i ? s.icon : s.iconOff,
            size: 21,
            color: i ? f.colors.primary : '#9AA1AC'
          }), (0, u.jsx)(n.default, {
            style: [p.tabLabel, i && {
              color: f.colors.primary,
              fontWeight: '800'
            }],
            children: s.label
          })]
        }, r)
      };
    return (0, u.jsx)(r.default, {
      style: [p.wrap, {
        paddingBottom: Math.max(h.bottom, 8)
      }],
      children: (0, u.jsxs)(r.default, {
        style: p.barOuter,
        children: [(0, u.jsxs)(r.default, {
          style: p.bar,
          children: [j('index'), j('map'), (0, u.jsx)(r.default, {
            style: {
              width: 72
            }
          }), j('learn'), j('profile')]
        }), (0, u.jsx)(t.default, {
          onPress: () => x.push('/sos'),
          style: ({
            pressed: e
          }) => [p.sos, {
            opacity: e ? .9 : 1,
            transform: [{
              scale: e ? .96 : 1
            }]
          }],
          children: (0, u.jsxs)(s.LinearGradient, {
            colors: ['#E11B36', '#A80D26'],
            start: {
              x: .2,
              y: 0
            },
            end: {
              x: .8,
              y: 1
            },
            style: p.sosInner,
            children: [(0, u.jsx)(l.Ionicons, {
              name: "call",
              size: 23,
              color: "#fff"
            }), (0, u.jsx)(n.default, {
              style: p.sosText,
              children: "\u547c\u6551"
            })]
          })
        })]
      })
    })
  }, _r(d[0]);
  var t = e(_r(d[1])),
    o = e(_r(d[2])),
    n = e(_r(d[3])),
    r = e(_r(d[4])),
    s = _r(d[5]),
    l = _r(d[6]),
    i = _r(d[7]),
    c = _r(d[8]),
    f = _r(d[9]),
    u = _r(d[10]);
  const b = [{
    name: 'index',
    label: '\u9996\u9875',
    icon: 'home',
    iconOff: 'home-outline'
  }, {
    name: 'map',
    label: '\u5b88\u62a4\u5730\u56fe',
    icon: 'map',
    iconOff: 'map-outline'
  }, {
    name: 'learn',
    label: '\u5b66\u4e60',
    icon: 'book',
    iconOff: 'book-outline'
  }, {
    name: 'profile',
    label: '\u6211\u7684',
    icon: 'person',
    iconOff: 'person-outline'
  }];
  const p = o.default.create({
    wrap: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0
    },
    barOuter: {
      width: '100%',
      maxWidth: 560,
      alignSelf: 'center'
    },
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: 'rgba(255,255,255,0.98)',
      borderTopWidth: 1,
      borderTopColor: f.colors.line,
      paddingTop: 9,
      paddingBottom: 7,
      paddingHorizontal: 4,
      ...f.shadow.card
    },
    tab: {
      flex: 1,
      alignItems: 'center',
      gap: 3
    },
    tabLabel: {
      fontSize: 10,
      color: '#9AA1AC',
      fontWeight: '600'
    },
    sos: {
      position: 'absolute',
      top: -24,
      alignSelf: 'center',
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: '#fff',
      padding: 4,
      ...f.shadow.float
    },
    sosInner: {
      flex: 1,
      borderRadius: 28,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 1
    },
    sosText: {
      color: '#fff',
      fontSize: 10.5,
      fontWeight: '900',
      letterSpacing: 1
    }
  })
}, 787, [12, 245, 28, 188, 109, 790, 791, 788, 271, 789, 6]);