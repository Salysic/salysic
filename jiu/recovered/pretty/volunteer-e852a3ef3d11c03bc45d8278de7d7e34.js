__d(function(g, r, i, a, m, _e, d) {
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
      return z
    }
  });
  var t = r(d[0]),
    l = e(r(d[1])),
    s = e(r(d[2])),
    n = e(r(d[3])),
    o = e(r(d[4])),
    c = e(r(d[5])),
    f = e(r(d[6])),
    u = r(d[7]),
    h = r(d[8]),
    x = r(d[9]),
    p = r(d[10]),
    y = r(d[11]),
    j = r(d[12]),
    b = r(d[13]),
    S = r(d[14]),
    T = r(d[15]);

  function z() {
    const e = (0, x.useRouter)(),
      [n, z] = (0, t.useState)(null),
      [k, w] = (0, t.useState)([]),
      [I, B] = (0, t.useState)(''),
      [W, P] = (0, t.useState)([]),
      [v, R] = (0, t.useState)(!0),
      [A, O] = (0, t.useState)(!1),
      _ = (0, t.useCallback)(async () => {
        const [e, t, l] = await Promise.all([(0, y.api)('/volunteers/me').catch(() => null), (0, y.api)('/places').catch(() => ({
          items: []
        })), (0, y.api)('/tasks').catch(() => ({
          items: []
        }))]);
        z(e), w(t.items || []), P(l.items || []), !I && t.items?.length && B(t.items[0].id), R(!1)
      }, [I]);
    (0, x.useFocusEffect)((0, t.useCallback)(() => {
      _()
    }, [_]));
    const D = async () => {
      O(!0);
      try {
        await (0, y.api)('/volunteers/apply', {
          method: 'POST',
          body: {
            placeId: I
          }
        }), await _(), l.default.alert('\u7533\u8bf7\u5df2\u63d0\u4ea4', '\u7ba1\u7406\u5458\u5ba1\u6838\u901a\u8fc7\u540e\uff0c\u60a8\u5c31\u53ef\u4ee5\u63a5\u6536\u9644\u8fd1\u547c\u6551\u4efb\u52a1\u3002')
      } catch (e) {
        l.default.alert('\u63d0\u4ea4\u5931\u8d25', e?.message || '')
      } finally {
        O(!1)
      }
    }, E = async e => {
      try {
        await (0, y.api)(`/tasks/${e.id}/accept`, {
          method: 'POST'
        }), l.default.alert('\u5df2\u63a5\u5355', '\u8bf7\u6309\u4efb\u52a1\u65f6\u95f4\u5230\u8fbe\u73b0\u573a\u5e76\u7b7e\u5230\u3002'), await _()
      } catch (e) {
        l.default.alert('\u63a5\u5355\u5931\u8d25', e?.message || '')
      }
    };
    return v ? (0, T.jsxs)(p.Screen, {
      children: [(0, T.jsx)(p.TopBar, {
        title: "\u6551\u62a4\u5458"
      }), (0, T.jsx)(p.Loading, {})]
    }) : n ? (0, T.jsxs)(p.Screen, {
      children: [(0, T.jsx)(p.TopBar, {
        title: "\u6551\u62a4\u5458\u5de5\u4f5c\u53f0",
        subtitle: n.place || ''
      }), (0, T.jsxs)(h.LinearGradient, {
        colors: ['#149C98', '#0B615E'],
        start: {
          x: 0,
          y: 0
        },
        end: {
          x: 1,
          y: 1
        },
        style: C.panel,
        children: [(0, T.jsxs)(f.default, {
          style: {
            flexDirection: 'row',
            alignItems: 'center'
          },
          children: [(0, T.jsx)(f.default, {
            style: C.panelIcon,
            children: (0, T.jsx)(u.Ionicons, {
              name: "shield-checkmark",
              size: 28,
              color: "#fff"
            })
          }), (0, T.jsxs)(f.default, {
            style: {
              flex: 1,
              marginLeft: 12
            },
            children: [(0, T.jsx)(c.default, {
              style: {
                color: '#fff',
                fontSize: 19,
                fontWeight: '900'
              },
              children: n.level || '\u6551\u62a4\u5458'
            }), (0, T.jsxs)(c.default, {
              style: {
                color: 'rgba(255,255,255,0.76)',
                fontSize: 11,
                marginTop: 4
              },
              children: [n.place || '', " \xb7 \u7d2f\u8ba1\u670d\u52a1 ", n.hours || 0, " \u5c0f\u65f6"]
            })]
          }), (0, T.jsx)(p.Badge, {
            text: n.pending ? '\u5f85\u5ba1\u6838' : n.duty ? '\u503c\u5b88\u4e2d' : '\u79bb\u7ebf',
            tone: n.pending ? 'amber' : n.duty ? 'green' : 'gray'
          })]
        }), !n.pending && (0, T.jsxs)(f.default, {
          style: C.dutyRow,
          children: [(0, T.jsxs)(f.default, {
            style: {
              flex: 1
            },
            children: [(0, T.jsx)(c.default, {
              style: {
                color: '#fff',
                fontSize: 13,
                fontWeight: '800'
              },
              children: "\u63a5\u6536\u547c\u6551\u4efb\u52a1"
            }), (0, T.jsx)(c.default, {
              style: {
                color: 'rgba(255,255,255,0.7)',
                fontSize: 10,
                marginTop: 3
              },
              children: "\u5f00\u542f\u540e\u4e0a\u62a5\u4f4d\u7f6e\uff0c\u63a5\u6536\u9644\u8fd1 500 \u7c73\u547c\u6551"
            })]
          }), (0, T.jsx)(o.default, {
            value: !!n.duty,
            onValueChange: async e => {
              O(!0);
              try {
                const t = await (0, j.getFix)(),
                  l = await (0, y.api)('/volunteers/me/duty', {
                    method: 'POST',
                    body: {
                      duty: e,
                      lat: t.lat,
                      lng: t.lng
                    }
                  });
                z(l)
              } catch (e) {
                l.default.alert('\u64cd\u4f5c\u5931\u8d25', e?.message || '')
              } finally {
                O(!1)
              }
            },
            disabled: A,
            trackColor: {
              true: 'rgba(255,255,255,0.5)',
              false: 'rgba(255,255,255,0.18)'
            },
            thumbColor: "#fff"
          })]
        })]
      }), (0, T.jsx)(c.default, {
        style: C.section,
        children: "\u6211\u7684\u670d\u52a1\u4efb\u52a1"
      }), n.tasks?.length ? n.tasks.map(e => (0, T.jsxs)(p.Card, {
        style: {
          marginBottom: 9
        },
        children: [(0, T.jsxs)(f.default, {
          style: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 7
          },
          children: [(0, T.jsx)(p.Badge, {
            text: 'completed' === e.status ? '\u5df2\u5b8c\u6210' : 'checked_in' === e.status ? '\u5df2\u7b7e\u5230' : '\u5df2\u63a5\u5355',
            tone: 'completed' === e.status ? 'green' : 'teal'
          }), (0, T.jsx)(p.AppText, {
            style: {
              flex: 1,
              fontSize: 14,
              fontWeight: '900'
            },
            children: e.title
          }), (0, T.jsxs)(c.default, {
            style: {
              fontSize: 10,
              color: S.colors.faint
            },
            children: [e.hours || 0, "h"]
          })]
        }), (0, T.jsxs)(p.AppText, {
          style: {
            fontSize: 11,
            color: S.colors.faint,
            marginTop: 6
          },
          children: [e.place, " \xb7 ", (0, b.dateTime)(e.start)]
        })]
      }, e.id)) : (0, T.jsx)(p.Card, {
        children: (0, T.jsx)(p.Empty, {
          icon: "clipboard-outline",
          title: "\u6682\u65e0\u670d\u52a1\u4efb\u52a1",
          desc: "\u63a5\u5355\u540e\u7684\u4efb\u52a1\u4f1a\u663e\u793a\u5728\u8fd9\u91cc"
        })
      }), (0, T.jsx)(c.default, {
        style: C.section,
        children: "\u53ef\u63a5\u4efb\u52a1"
      }), 0 === W.length ? (0, T.jsx)(p.Card, {
        children: (0, T.jsx)(p.Empty, {
          icon: "calendar-outline",
          title: "\u6682\u65e0\u5f00\u653e\u4efb\u52a1"
        })
      }) : W.map(e => (0, T.jsxs)(p.Card, {
        style: {
          marginBottom: 9
        },
        children: [(0, T.jsx)(p.AppText, {
          style: {
            fontSize: 14,
            fontWeight: '900'
          },
          children: e.title
        }), (0, T.jsxs)(p.AppText, {
          style: {
            fontSize: 11,
            color: S.colors.faint,
            marginTop: 5
          },
          children: [e.place, " \xb7 ", (0, b.dateTime)(e.start), " \xb7 ", e.hours || 1, " \u5c0f\u65f6"]
        }), (0, T.jsx)(p.Btn, {
          small: !0,
          label: "\u63a5\u53d7\u4efb\u52a1",
          variant: "teal",
          onPress: () => E(e),
          style: {
            marginTop: 10,
            alignSelf: 'flex-start'
          }
        })]
      }, e.id)), (0, T.jsx)(p.Btn, {
        label: "\u67e5\u770b\u6551\u62a4\u5458\u8d44\u8d28",
        variant: "ghost",
        onPress: () => e.push('/rescuer'),
        style: {
          marginTop: 8
        }
      })]
    }) : (0, T.jsxs)(p.Screen, {
      children: [(0, T.jsx)(p.TopBar, {
        title: "\u6210\u4e3a\u6551\u62a4\u5458",
        subtitle: "\u7528\u4e13\u4e1a\u4e0e\u52c7\u6c14\u5b88\u62a4\u8eab\u8fb9\u4eba"
      }), (0, T.jsxs)(h.LinearGradient, {
        colors: ['#149C98', '#0B615E'],
        start: {
          x: 0,
          y: 0
        },
        end: {
          x: 1,
          y: 1
        },
        style: C.hero,
        children: [(0, T.jsx)(f.default, {
          style: C.heroIcon,
          children: (0, T.jsx)(u.Ionicons, {
            name: "shield-checkmark",
            size: 38,
            color: "#fff"
          })
        }), (0, T.jsx)(c.default, {
          style: {
            color: '#fff',
            fontSize: 22,
            fontWeight: '900',
            marginTop: 12
          },
          children: "\u793e\u533a\u5b88\u62a4\u8005\u8ba1\u5212"
        }), (0, T.jsxs)(c.default, {
          style: {
            color: 'rgba(255,255,255,0.8)',
            fontSize: 11.5,
            lineHeight: 19,
            textAlign: 'center',
            marginTop: 8
          },
          children: ["\u52a0\u5165\u6301\u8bc1\u6551\u62a4\u5458\u961f\u4f0d\uff0c\u63a5\u6536 500 \u7c73\u5185\u547c\u6551\u4efb\u52a1\uff0c", '\n', "\u5728\u4e13\u4e1a\u6551\u63f4\u5230\u8fbe\u524d\u4e3a\u751f\u547d\u4e89\u53d6\u65f6\u95f4\u3002"]
        })]
      }), (0, T.jsxs)(p.Card, {
        style: {
          marginTop: 14
        },
        children: [(0, T.jsx)(c.default, {
          style: {
            fontSize: 14,
            fontWeight: '900',
            marginBottom: 10
          },
          children: "\u9009\u62e9\u6240\u5c5e\u8f96\u533a"
        }), (0, T.jsx)(f.default, {
          style: {
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 8
          },
          children: k.map(e => (0, T.jsx)(s.default, {
            onPress: () => B(e.id),
            style: [C.place, I === e.id && C.placeOn],
            children: (0, T.jsx)(c.default, {
              style: {
                fontSize: 12,
                color: I === e.id ? '#fff' : S.colors.ink,
                fontWeight: '700'
              },
              children: e.name
            })
          }, e.id))
        }), (0, T.jsx)(f.default, {
          style: {
            marginTop: 14
          },
          children: ['\u63a5\u6536\u9644\u8fd1\u547c\u6551\u4e0e\u8c03\u5ea6\u4efb\u52a1', '\u53c2\u4e0e\u793e\u533a\u6025\u6551\u57f9\u8bad\u4e0e\u6f14\u7ec3', '\u7d2f\u8ba1\u5fd7\u613f\u670d\u52a1\u65f6\u957f\u4e0e\u8d44\u8d28\u8ba4\u8bc1'].map(e => (0, T.jsxs)(f.default, {
            style: {
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              marginBottom: 8
            },
            children: [(0, T.jsx)(u.Ionicons, {
              name: "checkmark-circle",
              size: 15,
              color: S.colors.teal
            }), (0, T.jsx)(c.default, {
              style: {
                fontSize: 12,
                color: S.colors.sub
              },
              children: e
            })]
          }, e))
        }), (0, T.jsx)(p.Btn, {
          label: A ? '\u63d0\u4ea4\u4e2d\u2026' : '\u7533\u8bf7\u52a0\u5165\u6551\u62a4\u5458\u961f\u4f0d',
          variant: "teal",
          onPress: D,
          loading: A,
          disabled: !I
        })]
      }), (0, T.jsxs)(p.Card, {
        style: {
          marginTop: 12,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10
        },
        children: [(0, T.jsx)(u.Ionicons, {
          name: "ribbon",
          size: 20,
          color: S.colors.primary
        }), (0, T.jsxs)(f.default, {
          style: {
            flex: 1
          },
          children: [(0, T.jsx)(p.AppText, {
            style: {
              fontSize: 12.5,
              fontWeight: '800'
            },
            children: "\u5df2\u6709\u6551\u62a4\u5458\u8bc1\u4e66\uff1f"
          }), (0, T.jsx)(p.AppText, {
            style: {
              fontSize: 10.5,
              color: S.colors.faint,
              marginTop: 2
            },
            children: "\u63d0\u4ea4\u8d44\u8d28\u8ba4\u8bc1\uff0c\u5ba1\u6838\u901a\u8fc7\u540e\u83b7\u5f97\u6d3e\u5355\u8d44\u683c"
          })]
        }), (0, T.jsx)(s.default, {
          onPress: () => e.push('/rescuer'),
          children: (0, T.jsx)(c.default, {
            style: {
              color: S.colors.primary,
              fontSize: 12,
              fontWeight: '800'
            },
            children: "\u53bb\u8ba4\u8bc1"
          })
        })]
      })]
    })
  }
  const C = n.default.create({
    hero: {
      borderRadius: 22,
      padding: 22,
      alignItems: 'center',
      ...S.shadow.float
    },
    heroIcon: {
      width: 72,
      height: 72,
      borderRadius: 24,
      backgroundColor: 'rgba(255,255,255,0.15)',
      alignItems: 'center',
      justifyContent: 'center'
    },
    place: {
      paddingHorizontal: 13,
      paddingVertical: 9,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: S.colors.line,
      backgroundColor: '#fff'
    },
    placeOn: {
      backgroundColor: S.colors.teal,
      borderColor: S.colors.teal
    },
    panel: {
      borderRadius: 20,
      padding: 18,
      ...S.shadow.float
    },
    panelIcon: {
      width: 54,
      height: 54,
      borderRadius: 18,
      backgroundColor: 'rgba(255,255,255,0.15)',
      alignItems: 'center',
      justifyContent: 'center'
    },
    dutyRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: 'rgba(255,255,255,0.12)',
      borderRadius: 13,
      padding: 12,
      marginTop: 14
    },
    section: {
      fontSize: 15,
      fontWeight: '900',
      marginTop: 20,
      marginBottom: 9
    }
  })
}, 786, [12, 101, 245, 28, 253, 188, 109, 791, 790, 788, 792, 796, 797, 798, 789, 6]);