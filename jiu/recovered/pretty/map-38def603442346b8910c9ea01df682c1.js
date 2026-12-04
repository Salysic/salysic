__d(function(g, _r, _i, _a, _m, _e, d) {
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
      return y
    }
  });
  var t = _r(d[0]),
    o = e(_r(d[1])),
    n = e(_r(d[2])),
    l = e(_r(d[3])),
    r = e(_r(d[4])),
    s = e(_r(d[5])),
    i = _r(d[6]),
    a = _r(d[7]),
    c = _r(d[8]),
    u = _r(d[9]),
    h = _r(d[10]),
    f = _r(d[11]),
    b = _r(d[12]),
    p = _r(d[13]),
    m = _r(d[14]);
  const x = {
    aed: {
      color: '#C8102E',
      bg: '#FCEBEE',
      icon: 'medkit',
      label: 'AED'
    },
    vehicle: {
      color: '#2563EB',
      bg: '#EAF0FE',
      icon: 'car-sport',
      label: '\u6025\u6551\u8f66'
    },
    incident: {
      color: '#D97706',
      bg: '#FEF3E2',
      icon: 'alert',
      label: '\u547c\u6551'
    },
    volunteer: {
      color: '#149C98',
      bg: '#E7F6F5',
      icon: 'people',
      label: '\u6551\u62a4\u5458'
    }
  };

  function y() {
    const e = (0, c.useRouter)(),
      [l, y] = (0, t.useState)(null),
      [w, k] = (0, t.useState)([]),
      [C, z] = (0, t.useState)([]),
      [S, I] = (0, t.useState)([]),
      [E, T] = (0, t.useState)([]),
      [v, B] = (0, t.useState)('all'),
      [F, R] = (0, t.useState)(null),
      [D, P] = (0, t.useState)(!0),
      [W, $] = (0, t.useState)(!1),
      A = (0, t.useCallback)(async () => {
        const [e, t, o, n, l] = await Promise.all([(0, b.getFix)(), (0, f.api)('/aeds').catch(() => ({
          items: []
        })), (0, f.api)('/vehicles').catch(() => ({
          items: []
        })), (0, f.api)('/incidents/nearby').catch(() => ({
          items: []
        })), (0, f.api)('/volunteers').catch(() => ({
          items: []
        }))]);
        y(e), k(t.items || []), z(o.items || []), I(n.items || []), T(l.items || []), P(!1)
      }, []);
    (0, c.useFocusEffect)((0, t.useCallback)(() => {
      A()
    }, [A]));
    const M = (0, t.useMemo)(() => {
        const e = [];
        return w.forEach(t => e.push({
          key: `aed-${t.id}`,
          kind: 'aed',
          name: t.name,
          sub: t.address || t.place,
          lat: t.location?.lat,
          lng: t.location?.lng,
          tone: 'red',
          raw: t
        })), C.forEach(t => e.push({
          key: `veh-${t.id}`,
          kind: 'vehicle',
          name: t.name,
          sub: `${t.zone||t.place||''} \xb7 \u7535\u91cf ${t.battery}%`,
          lat: t.location?.lat,
          lng: t.location?.lng,
          tone: 'blue',
          raw: t
        })), S.forEach(t => e.push({
          key: `inc-${t.id}`,
          kind: 'incident',
          name: t.place || '\u9644\u8fd1\u547c\u6551',
          sub: `${t.status} \xb7 ${(0,b.distanceText)(t.distanceMeters)}`,
          tone: 'amber',
          raw: t
        })), E.forEach(t => e.push({
          key: `vol-${t.id}`,
          kind: 'volunteer',
          name: t.name || '\u6551\u62a4\u5458',
          sub: `${t.level||''}${t.duty?' \xb7 \u503c\u5b88\u4e2d':''}`,
          tone: 'teal',
          raw: t
        })), e
      }, [w, C, S, E]),
      O = M.filter(e => 'all' === v || e.kind === v),
      H = O.filter(e => null != e.lat && null != e.lng).map(e => {
        const t = l || {
          lat: 38.04276,
          lng: 114.51486
        };
        let o = 111320 * (e.lng - t.lng) * Math.cos(t.lat * Math.PI / 180) / 6,
          n = 111e3 * (t.lat - e.lat) / 6;
        const r = Math.sqrt(o * o + n * n);
        return r > 125 && (o = o / r * 125, n = n / r * 125), {
          ...e,
          x: o,
          y: n
        }
      }),
      V = {
        aed: w.length,
        vehicle: C.length,
        incident: S.length,
        volunteer: E.filter(e => e.duty).length
      };
    return (0, m.jsxs)(u.Screen, {
      edges: ['top'],
      refreshControl: (0, m.jsx)(n.default, {
        refreshing: W,
        onRefresh: async () => {
          $(!0), await A(), $(!1)
        },
        tintColor: p.colors.primary
      }),
      children: [(0, m.jsxs)(s.default, {
        style: j.header,
        children: [(0, m.jsx)(h.BrandLockup, {
          compact: !0
        }), (0, m.jsx)(o.default, {
          style: j.iconBtn,
          onPress: async () => {
            const e = await (0, b.getFix)();
            y(e)
          },
          children: (0, m.jsx)(a.Ionicons, {
            name: "locate",
            size: 20,
            color: p.colors.ink
          })
        })]
      }), (0, m.jsxs)(s.default, {
        style: {
          marginBottom: 12
        },
        children: [(0, m.jsx)(r.default, {
          style: j.title,
          children: "\u5b88\u62a4\u5730\u56fe"
        }), (0, m.jsx)(r.default, {
          style: j.sub,
          children: "AED\u3001\u6025\u6551\u8f66\u4e0e\u793e\u533a\u6551\u62a4\u5458\u5b9e\u65f6\u5206\u5e03"
        })]
      }), (0, m.jsx)(s.default, {
        style: j.chips,
        children: [
          ['all', '\u5168\u90e8', M.length],
          ['aed', 'AED', V.aed],
          ['vehicle', '\u6025\u6551\u8f66', V.vehicle],
          ['incident', '\u547c\u6551', V.incident]
        ].map(([e, t, n]) => (0, m.jsx)(o.default, {
          onPress: () => B(e),
          style: [j.chip, v === e && j.chipOn],
          children: (0, m.jsxs)(r.default, {
            style: [j.chipText, v === e && j.chipTextOn],
            children: [t, " ", n]
          })
        }, e))
      }), (0, m.jsxs)(i.LinearGradient, {
        colors: ['#EAF7F6', '#F7FBFA', '#FFF4F5'],
        start: {
          x: 0,
          y: 0
        },
        end: {
          x: 1,
          y: 1
        },
        style: j.map,
        children: [
          [1, 2, 3].map(e => (0, m.jsx)(s.default, {
            style: [j.ring, {
              width: 100 + 78 * e,
              height: 100 + 78 * e,
              borderRadius: (100 + 78 * e) / 2
            }]
          }, e)), (0, m.jsx)(s.default, {
            style: j.crossH
          }), (0, m.jsx)(s.default, {
            style: j.crossV
          }), (0, m.jsxs)(s.default, {
            style: j.me,
            children: [(0, m.jsx)(s.default, {
              style: j.mePulse
            }), (0, m.jsx)(s.default, {
              style: j.meDot,
              children: (0, m.jsx)(a.Ionicons, {
                name: "navigate",
                size: 12,
                color: "#fff"
              })
            })]
          }), (0, m.jsxs)(r.default, {
            style: j.meLabel,
            children: ["\u6211\u7684\u4f4d\u7f6e \xb7 ", 'gps' === l?.source ? 'GPS' : '\u9ed8\u8ba4\u8f96\u533a']
          }), H.map(e => {
            const t = x[e.kind];
            return (0, m.jsx)(o.default, {
              onPress: () => R(e),
              style: [j.pin, {
                transform: [{
                  translateX: e.x
                }, {
                  translateY: e.y
                }]
              }],
              children: (0, m.jsx)(s.default, {
                style: [j.pinBubble, {
                  backgroundColor: t.color
                }],
                children: (0, m.jsx)(a.Ionicons, {
                  name: t.icon,
                  size: 14,
                  color: "#fff"
                })
              })
            }, e.key)
          }), 0 === O.length && !D && (0, m.jsx)(s.default, {
            style: j.mapEmpty,
            children: (0, m.jsx)(r.default, {
              style: {
                fontSize: 12,
                color: p.colors.sub
              },
              children: "\u672c\u8f96\u533a\u6682\u65e0\u53ef\u663e\u793a\u7684\u8d44\u6e90\u70b9\u4f4d"
            })
          }), (0, m.jsx)(s.default, {
            style: j.legend,
            children: Object.entries(x).slice(0, 3).map(([e, t]) => (0, m.jsxs)(s.default, {
              style: {
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4
              },
              children: [(0, m.jsx)(s.default, {
                style: {
                  width: 7,
                  height: 7,
                  borderRadius: 4,
                  backgroundColor: t.color
                }
              }), (0, m.jsx)(r.default, {
                style: {
                  fontSize: 8.5,
                  color: p.colors.sub
                },
                children: t.label
              })]
            }, e))
          })
        ]
      }), !!F && (0, m.jsxs)(u.Card, {
        style: {
          marginTop: 12
        },
        children: [(0, m.jsxs)(s.default, {
          style: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 11
          },
          children: [(0, m.jsx)(s.default, {
            style: [j.detailIcon, {
              backgroundColor: x[F.kind].bg
            }],
            children: (0, m.jsx)(a.Ionicons, {
              name: x[F.kind].icon,
              size: 22,
              color: x[F.kind].color
            })
          }), (0, m.jsxs)(s.default, {
            style: {
              flex: 1
            },
            children: [(0, m.jsx)(u.AppText, {
              style: {
                fontSize: 15,
                fontWeight: '900'
              },
              children: F.name
            }), (0, m.jsxs)(u.AppText, {
              style: {
                fontSize: 11,
                color: p.colors.sub,
                marginTop: 4
              },
              children: [F.sub, null != F.lat ? ` \xb7 ${(0,b.distanceText)((0,b.distanceMeters)(l||{lat:38.04276,lng:114.51486},{lat:F.lat,lng:F.lng}))}` : '']
            })]
          }), (0, m.jsx)(o.default, {
            onPress: () => R(null),
            hitSlop: 10,
            children: (0, m.jsx)(a.Ionicons, {
              name: "close",
              size: 18,
              color: p.colors.faint
            })
          })]
        }), 'aed' === F.kind && (0, m.jsxs)(s.default, {
          style: {
            flexDirection: 'row',
            gap: 9,
            marginTop: 12
          },
          children: [(0, m.jsx)(u.Badge, {
            text: `\u7535\u91cf ${F.raw.battery??'\u2014'}%`,
            tone: "teal"
          }), (0, m.jsx)(u.Badge, {
            text: 'available' === F.raw.status ? '\u53ef\u7528' : F.raw.status || '\u72b6\u6001\u672a\u77e5',
            tone: 'available' === F.raw.status ? 'green' : 'amber'
          }), !!F.raw.hours && (0, m.jsx)(u.Badge, {
            text: F.raw.hours,
            tone: "gray"
          })]
        }), 'incident' === F.kind && (0, m.jsxs)(o.default, {
          onPress: () => e.push(`/incident/${F.raw.id}`),
          style: j.linkBtn,
          children: [(0, m.jsx)(r.default, {
            style: {
              color: p.colors.primary,
              fontSize: 12.5,
              fontWeight: '800'
            },
            children: "\u67e5\u770b\u547c\u6551\u8be6\u60c5"
          }), (0, m.jsx)(a.Ionicons, {
            name: "chevron-forward",
            size: 15,
            color: p.colors.primary
          })]
        }), 'aed' === F.kind && (0, m.jsxs)(o.default, {
          onPress: () => e.push('/aed'),
          style: j.linkBtn,
          children: [(0, m.jsx)(r.default, {
            style: {
              color: p.colors.primary,
              fontSize: 12.5,
              fontWeight: '800'
            },
            children: "\u67e5\u770b AED \u8be6\u60c5\u4e0e\u5de1\u68c0"
          }), (0, m.jsx)(a.Ionicons, {
            name: "chevron-forward",
            size: 15,
            color: p.colors.primary
          })]
        })]
      }), (0, m.jsxs)(s.default, {
        children: [(0, m.jsx)(r.default, {
          style: j.sectionTitle,
          children: "\u9644\u8fd1\u8d44\u6e90"
        }), D ? (0, m.jsx)(u.Loading, {
          text: "\u6b63\u5728\u5b9a\u4f4d\u4e0e\u52a0\u8f7d\u8d44\u6e90"
        }) : 0 === O.length ? (0, m.jsx)(u.Card, {
          children: (0, m.jsx)(u.Empty, {
            icon: "map-outline",
            title: "\u6682\u65e0\u8d44\u6e90\u70b9\u4f4d",
            desc: "\u8f96\u533a\u5185\u7684 AED\u3001\u8f66\u8f86\u4e0e\u6551\u62a4\u5458\u4f1a\u5b9e\u65f6\u663e\u793a\u5728\u8fd9\u91cc"
          })
        }) : O.slice(0, 8).map(e => {
          const t = x[e.kind];
          return (0, m.jsxs)(o.default, {
            onPress: () => R(e),
            style: j.resRow,
            children: [(0, m.jsx)(s.default, {
              style: [j.resIcon, {
                backgroundColor: t.bg
              }],
              children: (0, m.jsx)(a.Ionicons, {
                name: t.icon,
                size: 18,
                color: t.color
              })
            }), (0, m.jsxs)(s.default, {
              style: {
                flex: 1
              },
              children: [(0, m.jsx)(r.default, {
                style: {
                  fontSize: 13.5,
                  fontWeight: '800'
                },
                children: e.name
              }), (0, m.jsx)(r.default, {
                style: {
                  fontSize: 10.5,
                  color: p.colors.faint,
                  marginTop: 3
                },
                children: e.sub || t.label
              })]
            }), null != e.lat ? (0, m.jsx)(r.default, {
              style: {
                fontSize: 10.5,
                color: p.colors.sub
              },
              children: (0, b.distanceText)((0, b.distanceMeters)(l || {
                lat: 38.04276,
                lng: 114.51486
              }, {
                lat: e.lat,
                lng: e.lng
              }))
            }) : (0, m.jsx)(u.Badge, {
              text: t.label,
              tone: e.tone
            })]
          }, e.key)
        }), S.length > 0 && (0, m.jsxs)(u.Card, {
          style: {
            marginTop: 10,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 9
          },
          children: [(0, m.jsx)(a.Ionicons, {
            name: "alert-circle",
            size: 19,
            color: p.colors.amber
          }), (0, m.jsxs)(r.default, {
            style: {
              flex: 1,
              fontSize: 12,
              color: p.colors.sub
            },
            children: ["\u9644\u8fd1\u6709 ", S.length, " \u8d77\u8fdb\u884c\u4e2d\u7684\u547c\u6551\uff0c\u5982\u5177\u5907\u6551\u62a4\u80fd\u529b\u53ef\u5c31\u8fd1\u54cd\u5e94\u3002"]
          }), (0, m.jsx)(o.default, {
            onPress: () => e.push('/volunteer'),
            children: (0, m.jsx)(r.default, {
              style: {
                color: p.colors.primary,
                fontWeight: '800',
                fontSize: 12
              },
              children: "\u524d\u5f80"
            })
          })]
        })]
      })]
    })
  }
  const j = l.default.create({
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 4,
      paddingBottom: 10
    },
    iconBtn: {
      width: 40,
      height: 40,
      borderRadius: 13,
      backgroundColor: '#fff',
      alignItems: 'center',
      justifyContent: 'center',
      ...p.shadow.card
    },
    title: {
      fontSize: 24,
      fontWeight: '900',
      letterSpacing: 1
    },
    sub: {
      fontSize: 11.5,
      color: p.colors.faint,
      marginTop: 5
    },
    chips: {
      flexDirection: 'row',
      gap: 7,
      marginBottom: 10
    },
    chip: {
      paddingHorizontal: 11,
      paddingVertical: 7,
      borderRadius: 10,
      backgroundColor: '#fff',
      borderWidth: 1,
      borderColor: p.colors.line
    },
    chipOn: {
      backgroundColor: p.colors.primary,
      borderColor: p.colors.primary
    },
    chipText: {
      fontSize: 11,
      color: p.colors.sub,
      fontWeight: '700'
    },
    chipTextOn: {
      color: '#fff'
    },
    map: {
      height: 330,
      borderRadius: 22,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: '#E1F0EE'
    },
    ring: {
      position: 'absolute',
      borderWidth: 1,
      borderColor: 'rgba(20,156,152,0.13)'
    },
    crossH: {
      position: 'absolute',
      height: 1,
      left: 20,
      right: 20,
      backgroundColor: 'rgba(20,156,152,0.08)'
    },
    crossV: {
      position: 'absolute',
      width: 1,
      top: 20,
      bottom: 20,
      backgroundColor: 'rgba(20,156,152,0.08)'
    },
    me: {
      alignItems: 'center',
      justifyContent: 'center'
    },
    mePulse: {
      position: 'absolute',
      width: 46,
      height: 46,
      borderRadius: 23,
      backgroundColor: 'rgba(200,16,46,0.12)'
    },
    meDot: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: p.colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 3,
      borderColor: '#fff',
      ...p.shadow.card
    },
    meLabel: {
      position: 'absolute',
      bottom: 54,
      fontSize: 9,
      color: p.colors.primary,
      fontWeight: '700',
      backgroundColor: 'rgba(255,255,255,0.8)',
      paddingHorizontal: 7,
      paddingVertical: 3,
      borderRadius: 6
    },
    pin: {
      position: 'absolute',
      alignItems: 'center',
      justifyContent: 'center'
    },
    pinBubble: {
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2.5,
      borderColor: '#fff',
      ...p.shadow.card
    },
    mapEmpty: {
      position: 'absolute',
      bottom: 22,
      backgroundColor: 'rgba(255,255,255,0.9)',
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 8
    },
    legend: {
      position: 'absolute',
      left: 12,
      bottom: 12,
      flexDirection: 'row',
      gap: 10,
      backgroundColor: 'rgba(255,255,255,0.86)',
      paddingHorizontal: 9,
      paddingVertical: 6,
      borderRadius: 8
    },
    detailIcon: {
      width: 44,
      height: 44,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center'
    },
    linkBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 12,
      borderTopWidth: 1,
      borderTopColor: p.colors.line,
      paddingTop: 11
    },
    sectionTitle: {
      fontSize: 15.5,
      fontWeight: '900',
      marginTop: 20,
      marginBottom: 9
    },
    resRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      backgroundColor: '#fff',
      borderRadius: 14,
      padding: 11,
      marginBottom: 8,
      ...p.shadow.card
    },
    resIcon: {
      width: 38,
      height: 38,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center'
    }
  })
}, 764, [12, 245, 132, 28, 188, 109, 790, 791, 788, 792, 793, 796, 797, 789, 6]);