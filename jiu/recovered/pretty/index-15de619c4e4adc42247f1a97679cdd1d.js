__d(function(g, _r, _i, a, m, _e, d) {
  "use strict";

  function e(e) {
    return e && e.__esModule ? e : {
      default: e
    }
  }
  Object.defineProperty(_e, '__esModule', {
    value: !0
  }), Object.defineProperty(_e, "default", {
    enumerable: !0,
    get: function() {
      return T
    }
  });
  var t = _r(d[0]),
    o = e(_r(d[1])),
    n = e(_r(d[2])),
    s = e(_r(d[3])),
    i = e(_r(d[4])),
    r = e(_r(d[5])),
    l = e(_r(d[6])),
    c = _r(d[7]),
    u = _r(d[8]),
    f = _r(d[9]),
    h = _r(d[10]),
    p = _r(d[11]),
    x = _r(d[12]),
    j = _r(d[13]),
    b = _r(d[14]),
    y = _r(d[15]),
    I = _r(d[16]),
    C = _r(d[17]),
    S = _r(d[18]);

  function T() {
    const e = (0, f.useRouter)(),
      {
        user: i
      } = (0, j.useAuth)(),
      [T, D] = (0, t.useState)(null),
      [B, v] = (0, t.useState)(0),
      [P, R] = (0, t.useState)([]),
      [F, A] = (0, t.useState)(null),
      [W, O] = (0, t.useState)('\u672c\u8f96\u533a'),
      [L, H] = (0, t.useState)(!1),
      [$, q] = (0, t.useState)(!1),
      M = (0, t.useRef)(!1),
      _ = (0, t.useCallback)(async () => {
        const [e, t, o, n, s] = await Promise.all([(0, b.api)('/home/summary').catch(() => null), (0, b.api)('/notifications').catch(() => null), (0, b.api)('/incidents?mine=1').catch(() => ({
          items: []
        })), (0, b.api)('/announcements').catch(() => ({
          items: []
        })), (0, b.api)('/places').catch(() => ({
          items: []
        }))]);
        e && D(e), t && v(t.unread || 0), R(o.items || []), A((n.items || [])[0] || null);
        const r = i?.roles?.find(e => e.placeId)?.placeId,
          l = (s.items || []).find(e => e.id === r);
        O(l ? l.name : '\u672c\u8f96\u533a')
      }, [i]);
    (0, f.useFocusEffect)((0, t.useCallback)(() => {
      _();
      const e = setInterval(_, 2e4);
      return () => clearInterval(e)
    }, [_]));
    const V = P.find(e => !['closed', 'cancelled'].includes(e.status)),
      G = (new Date).getHours(),
      N = G < 6 ? '\u591c\u6df1\u4e86' : G < 11 ? '\u65e9\u4e0a\u597d' : G < 14 ? '\u4e2d\u5348\u597d' : G < 19 ? '\u4e0b\u5348\u597d' : '\u665a\u4e0a\u597d',
      U = W;
    return (0, S.jsxs)(h.Screen, {
      edges: ['top'],
      scroll: !0,
      footer: null,
      children: [(0, S.jsxs)(l.default, {
        style: E.header,
        children: [(0, S.jsx)(p.BrandLockup, {
          compact: !0
        }), (0, S.jsx)(l.default, {
          style: {
            flexDirection: 'row',
            gap: 9
          },
          children: (0, S.jsxs)(s.default, {
            style: E.iconBtn,
            onPress: () => e.push('/notifications'),
            children: [(0, S.jsx)(u.Ionicons, {
              name: "notifications-outline",
              size: 20,
              color: C.colors.ink
            }), B > 0 && (0, S.jsx)(l.default, {
              style: E.dot,
              children: (0, S.jsx)(r.default, {
                style: E.dotText,
                children: B > 9 ? '9+' : B
              })
            })]
          })
        })]
      }), (0, S.jsxs)(c.LinearGradient, {
        colors: ['#C8102E', '#9E0B24'],
        start: {
          x: 0,
          y: 0
        },
        end: {
          x: 1,
          y: 1
        },
        style: E.hero,
        children: [(0, S.jsx)(l.default, {
          style: E.heroOrb
        }), (0, S.jsx)(l.default, {
          style: E.heroOrb2
        }), (0, S.jsx)(p.BrandMark, {
          size: 92
        }), (0, S.jsxs)(l.default, {
          style: {
            flex: 1,
            marginLeft: 14
          },
          children: [(0, S.jsxs)(r.default, {
            style: E.heroHi,
            children: [N, "\uff0c", i?.name || '\u5c45\u6c11']
          }), (0, S.jsx)(r.default, {
            style: E.heroSub,
            children: "\u9752\u5fc3\u5b88\u62a4 \xb7 \u8ba9\u6bcf\u4e00\u6b21\u547c\u6551\u90fd\u6709\u4eba\u56de\u5e94"
          }), (0, S.jsxs)(l.default, {
            style: E.heroBadge,
            children: [(0, S.jsx)(u.Ionicons, {
              name: "location",
              size: 11,
              color: "#fff"
            }), (0, S.jsx)(r.default, {
              style: E.heroBadgeText,
              children: U
            })]
          })]
        })]
      }), !!V && (0, S.jsxs)(s.default, {
        onPress: () => e.push(`/incident/${V.id}`),
        style: E.activeBanner,
        children: [(0, S.jsx)(l.default, {
          style: E.activeIcon,
          children: (0, S.jsx)(u.Ionicons, {
            name: "pulse",
            size: 19,
            color: C.colors.primary
          })
        }), (0, S.jsxs)(l.default, {
          style: {
            flex: 1
          },
          children: [(0, S.jsx)(h.AppText, {
            style: {
              fontSize: 13.5,
              fontWeight: '900'
            },
            children: V.statusLabel || '\u547c\u6551\u5904\u7406\u4e2d'
          }), (0, S.jsxs)(h.AppText, {
            style: {
              fontSize: 11,
              color: C.colors.sub,
              marginTop: 4
            },
            children: [V.publicNo, " \xb7 ", null != V.dispatch?.etaMinutes ? `\u9884\u8ba1 ${V.dispatch.etaMinutes} \u5206\u949f\u5230\u8fbe` : `\u53d1\u8d77\u4e8e ${(0,I.relTime)(V.createdAt)}`]
          })]
        }), (0, S.jsx)(h.Badge, {
          text: "\u8fdb\u884c\u4e2d",
          tone: (0, I.statusTone)(V.status)
        }), (0, S.jsx)(u.Ionicons, {
          name: "chevron-forward",
          size: 17,
          color: C.colors.faint,
          style: {
            marginLeft: 6
          }
        })]
      }), (0, S.jsxs)(h.Card, {
        style: E.sosCard,
        children: [(0, S.jsxs)(l.default, {
          style: {
            alignItems: 'center'
          },
          children: [(0, S.jsx)(x.SosButton, {
            onComplete: async () => {
              if (!M.current) {
                M.current = !0, q(!0);
                try {
                  const t = await (0, y.getFix)(),
                    o = await (0, b.api)('/incidents', {
                      method: 'POST',
                      body: {
                        lat: t.lat,
                        lng: t.lng,
                        accuracy: t.accuracy,
                        source: 'app'
                      },
                      headers: {
                        'x-idempotency-key': `app-${i?.id}-${Date.now()}`
                      }
                    });
                  e.push(`/incident/${o.incident.id}?fresh=1`)
                } catch (e) {
                  o.default.alert('\u547c\u6551\u53d1\u9001\u5931\u8d25', e?.message || '\u8bf7\u76f4\u63a5\u62e8\u6253 120')
                } finally {
                  q(!1), M.current = !1
                }
              }
            },
            size: 190
          }), (0, S.jsx)(h.AppText, {
            style: {
              color: C.colors.faint,
              fontSize: 11.5,
              marginTop: 2,
              textAlign: 'center'
            },
            children: "\u6309\u4f4f\u4e0d\u653e\u76f4\u5230\u8fdb\u5ea6\u5b8c\u6210\uff0c\u5e73\u53f0\u5c06\u81ea\u52a8\u53d1\u9001\u5b9a\u4f4d\u5e76\u901a\u77e5\u6551\u63f4\u529b\u91cf"
          })]
        }), (0, S.jsxs)(l.default, {
          style: E.quickRow,
          children: [(0, S.jsx)(w, {
            icon: "call",
            label: "120 \u6025\u6551",
            tint: "#C8102E",
            bg: "#FCEBEE",
            onPress: () => n.default.openURL('tel:120').catch(() => {})
          }), (0, S.jsx)(w, {
            icon: "people",
            label: "\u7d27\u6025\u8054\u7cfb\u4eba",
            tint: "#149C98",
            bg: "#E7F6F5",
            onPress: () => e.push('/contacts')
          }), (0, S.jsx)(w, {
            icon: "shield",
            label: "\u6551\u62a4\u5458",
            tint: "#D97706",
            bg: "#FEF3E2",
            onPress: () => e.push('/volunteer')
          })]
        })]
      }), (0, S.jsxs)(l.default, {
        style: E.stats,
        children: [(0, S.jsx)(z, {
          value: T?.aedTotal ?? '\u2014',
          label: "AED \u70b9\u4f4d",
          icon: "medkit"
        }), (0, S.jsx)(z, {
          value: T?.volunteerOnline ?? '\u2014',
          label: "\u5728\u7ebf\u6551\u62a4\u5458",
          icon: "people"
        }), (0, S.jsx)(z, {
          value: T ? `${T.avgResponseMinutes}` : '\u2014',
          suffix: "\u5206",
          label: "\u5e73\u5747\u54cd\u5e94",
          icon: "timer"
        }), (0, S.jsx)(z, {
          value: T?.trainingOpen ?? '\u2014',
          label: "\u5f00\u653e\u57f9\u8bad",
          icon: "school"
        })]
      }), (0, S.jsxs)(l.default, {
        style: E.sectionHead,
        children: [(0, S.jsx)(r.default, {
          style: E.sectionTitle,
          children: "\u6025\u6551\u670d\u52a1"
        }), (0, S.jsx)(r.default, {
          style: E.sectionSub,
          children: "\u5173\u952e\u65f6\u523b\uff0c\u89e6\u624b\u53ef\u53ca"
        })]
      }), (0, S.jsxs)(l.default, {
        style: E.grid,
        children: [(0, S.jsx)(k, {
          icon: "map",
          title: "AED \u5730\u56fe",
          desc: "\u67e5\u627e\u6700\u8fd1\u9664\u98a4\u5668",
          color: "#C8102E",
          bg: "#FCEBEE",
          onPress: () => e.push('/aed')
        }), (0, S.jsx)(k, {
          icon: "sparkles",
          title: "\u6025\u6551\u52a9\u624b",
          desc: "AI \u5206\u6b65\u6307\u5bfc",
          color: "#149C98",
          bg: "#E7F6F5",
          onPress: () => e.push('/assistant')
        }), (0, S.jsx)(k, {
          icon: "book",
          title: "\u6025\u6551\u8bfe\u5802",
          desc: "\u5b66\u4f1a\u6551\u4eba\u6280\u80fd",
          color: "#2563EB",
          bg: "#EAF0FE",
          onPress: () => e.push('/training')
        }), (0, S.jsx)(k, {
          icon: "watch",
          title: "\u667a\u80fd\u8bbe\u5907",
          desc: "\u5065\u5eb7\u76d1\u6d4b\u8054\u52a8",
          color: "#7C3AED",
          bg: "#F3EEFE",
          onPress: () => e.push('/devices')
        })]
      }), !!F && (0, S.jsxs)(S.Fragment, {
        children: [(0, S.jsxs)(l.default, {
          style: E.sectionHead,
          children: [(0, S.jsx)(r.default, {
            style: E.sectionTitle,
            children: "\u793e\u533a\u516c\u544a"
          }), (0, S.jsx)(r.default, {
            style: E.more,
            onPress: () => e.push('/announcements'),
            children: "\u5168\u90e8"
          })]
        }), (0, S.jsx)(s.default, {
          onPress: () => e.push('/announcements'),
          children: (0, S.jsxs)(h.Card, {
            style: {
              flexDirection: 'row',
              gap: 12,
              alignItems: 'flex-start'
            },
            children: [(0, S.jsx)(l.default, {
              style: E.noticeIcon,
              children: (0, S.jsx)(u.Ionicons, {
                name: "megaphone",
                size: 17,
                color: C.colors.primary
              })
            }), (0, S.jsxs)(l.default, {
              style: {
                flex: 1
              },
              children: [(0, S.jsx)(h.AppText, {
                style: {
                  fontSize: 13.5,
                  fontWeight: '800'
                },
                numberOfLines: 1,
                children: F.title
              }), (0, S.jsx)(h.AppText, {
                style: {
                  fontSize: 11.5,
                  color: C.colors.sub,
                  marginTop: 5,
                  lineHeight: 18
                },
                numberOfLines: 2,
                children: F.body
              }), (0, S.jsx)(h.AppText, {
                style: {
                  fontSize: 10,
                  color: C.colors.faint,
                  marginTop: 7
                },
                children: (0, I.relTime)(F.createdAt)
              })]
            })]
          })
        })]
      }), (0, S.jsxs)(l.default, {
        style: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          marginTop: 28
        },
        children: [(0, S.jsx)(u.Ionicons, {
          name: "shield-checkmark",
          size: 13,
          color: C.colors.teal
        }), (0, S.jsx)(r.default, {
          style: {
            color: C.colors.faint,
            fontSize: 10,
            letterSpacing: .5
          },
          children: "\u667a\u62a4\u65b9\u821f \xb7 \u793e\u533a\u6025\u6551\u4e92\u52a9\u7f51\u7edc"
        })]
      })]
    })
  }

  function w({
    icon: e,
    label: t,
    tint: o,
    bg: n,
    onPress: i
  }) {
    return (0, S.jsxs)(s.default, {
      onPress: i,
      style: E.quick,
      children: [(0, S.jsx)(l.default, {
        style: [E.quickIcon, {
          backgroundColor: n
        }],
        children: (0, S.jsx)(u.Ionicons, {
          name: e,
          size: 18,
          color: o
        })
      }), (0, S.jsx)(r.default, {
        style: {
          fontSize: 11.5,
          fontWeight: '700',
          color: C.colors.ink
        },
        children: t
      })]
    })
  }

  function z({
    value: e,
    suffix: t,
    label: o,
    icon: n
  }) {
    return (0, S.jsxs)(l.default, {
      style: E.stat,
      children: [(0, S.jsx)(u.Ionicons, {
        name: n,
        size: 14,
        color: C.colors.primary
      }), (0, S.jsxs)(r.default, {
        style: E.statValue,
        children: [e, (0, S.jsx)(r.default, {
          style: {
            fontSize: 9.5,
            color: C.colors.faint
          },
          children: t || ''
        })]
      }), (0, S.jsx)(r.default, {
        style: E.statLabel,
        children: o
      })]
    })
  }

  function k({
    icon: e,
    title: t,
    desc: o,
    color: n,
    bg: i,
    onPress: c
  }) {
    return (0, S.jsxs)(s.default, {
      onPress: c,
      style: ({
        pressed: e
      }) => [E.gridItem, e && {
        opacity: .85
      }],
      children: [(0, S.jsx)(l.default, {
        style: [E.gridIcon, {
          backgroundColor: i
        }],
        children: (0, S.jsx)(u.Ionicons, {
          name: e,
          size: 21,
          color: n
        })
      }), (0, S.jsx)(r.default, {
        style: E.gridTitle,
        children: t
      }), (0, S.jsx)(r.default, {
        style: E.gridDesc,
        children: o
      })]
    })
  }
  const E = i.default.create({
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 4,
      paddingBottom: 14
    },
    iconBtn: {
      width: 40,
      height: 40,
      borderRadius: 13,
      backgroundColor: '#fff',
      alignItems: 'center',
      justifyContent: 'center',
      ...C.shadow.card
    },
    dot: {
      position: 'absolute',
      top: -3,
      right: -3,
      minWidth: 17,
      height: 17,
      borderRadius: 9,
      backgroundColor: C.colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 4,
      borderWidth: 2,
      borderColor: '#fff'
    },
    dotText: {
      color: '#fff',
      fontSize: 8.5,
      fontWeight: '800'
    },
    hero: {
      borderRadius: 22,
      padding: 18,
      flexDirection: 'row',
      alignItems: 'center',
      overflow: 'hidden',
      ...C.shadow.float
    },
    heroOrb: {
      position: 'absolute',
      right: -32,
      top: -46,
      width: 150,
      height: 150,
      borderRadius: 75,
      backgroundColor: 'rgba(255,255,255,0.08)'
    },
    heroOrb2: {
      position: 'absolute',
      right: 24,
      bottom: -58,
      width: 110,
      height: 110,
      borderRadius: 55,
      backgroundColor: 'rgba(255,255,255,0.06)'
    },
    heroHi: {
      color: '#fff',
      fontSize: 18,
      fontWeight: '900'
    },
    heroSub: {
      color: 'rgba(255,255,255,0.76)',
      fontSize: 10.5,
      marginTop: 6,
      letterSpacing: .4
    },
    heroBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: 'rgba(255,255,255,0.16)',
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
      alignSelf: 'flex-start',
      marginTop: 10
    },
    heroBadgeText: {
      color: '#fff',
      fontSize: 10,
      fontWeight: '700'
    },
    activeBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      backgroundColor: '#fff',
      borderRadius: 16,
      padding: 13,
      marginTop: 12,
      borderWidth: 1,
      borderColor: '#F7D9DE'
    },
    activeIcon: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: C.colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center'
    },
    sosCard: {
      marginTop: 14,
      paddingTop: 10,
      paddingBottom: 12,
      alignItems: 'stretch'
    },
    quickRow: {
      flexDirection: 'row',
      borderTopWidth: 1,
      borderTopColor: C.colors.line,
      paddingTop: 12,
      marginTop: 4
    },
    quick: {
      flex: 1,
      alignItems: 'center',
      gap: 6
    },
    quickIcon: {
      width: 38,
      height: 38,
      borderRadius: 13,
      alignItems: 'center',
      justifyContent: 'center'
    },
    stats: {
      flexDirection: 'row',
      marginTop: 14,
      backgroundColor: '#fff',
      borderRadius: 18,
      paddingVertical: 14,
      ...C.shadow.card
    },
    stat: {
      flex: 1,
      alignItems: 'center',
      gap: 3
    },
    statValue: {
      fontSize: 18,
      fontWeight: '900',
      color: C.colors.ink
    },
    statLabel: {
      fontSize: 9.5,
      color: C.colors.faint
    },
    sectionHead: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      marginTop: 24,
      marginBottom: 11
    },
    sectionTitle: {
      fontSize: 16.5,
      fontWeight: '900'
    },
    sectionSub: {
      fontSize: 10.5,
      color: C.colors.faint
    },
    more: {
      fontSize: 11.5,
      color: C.colors.sub
    },
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10
    },
    gridItem: {
      width: '48.4%',
      backgroundColor: '#fff',
      borderRadius: 17,
      padding: 14,
      ...C.shadow.card
    },
    gridIcon: {
      width: 40,
      height: 40,
      borderRadius: 13,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 10
    },
    gridTitle: {
      fontSize: 13.5,
      fontWeight: '800'
    },
    gridDesc: {
      fontSize: 10.5,
      color: C.colors.faint,
      marginTop: 4
    },
    noticeIcon: {
      width: 34,
      height: 34,
      borderRadius: 11,
      backgroundColor: C.colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center'
    }
  })
}, 762, [12, 101, 221, 245, 28, 188, 109, 790, 791, 788, 792, 793, 794, 795, 796, 797, 798, 789, 6]);