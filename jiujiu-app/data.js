/* 救在身边 · 共享数据层
 * App（index.html）与管理后台（admin.html）共同引用，避免车辆、辖区、AED、
 * 志愿者数据在两端各存一份导致漂移。修改数据只改这里。 */
(function () {
  'use strict';

  const SCENARIOS = {
    village: {
      key: 'village', label: '乡村', icon: 'home', place: '塔元庄村', sub: '河北 · 石家庄 · 正定县 · 信号良好',
      clinic: '塔元庄村卫生室', doctor: '李建国', doctorRole: '村医 · 全科 · 15 年经验',
      aed: '塔元庄村党群服务中心', aedDist: '450m',
      vol: '张桂芳', volRole: '持证急救员 · 邻里互助员',
      volCount: 8, resp: '4分20秒', eta: '3',
      resources: [
        { id: 'v-aed-1', type: 'aed', name: '塔元庄村党群服务中心 · AED', meta: 'AED · 24 小时可取', dist: '450m', time: '5 分钟' },
        { id: 'v-vol-1', type: 'vol', name: '张桂芳', meta: '持证急救员 · 在线', dist: '300m', time: '3 分钟' },
        { id: 'v-clinic-1', type: 'clinic', name: '塔元庄村卫生室', meta: '村医 李建国 · 值守中', dist: '800m', time: '6 分钟' }
      ]
    },
    community: {
      key: 'community', label: '社区', icon: 'users', place: '阳光社区', sub: '河北 · 石家庄 · 裕华区 · 信号良好',
      clinic: '阳光社区卫生服务站', doctor: '王雪梅', doctorRole: '全科医生 · 社区值守',
      aed: '阳光社区党群服务中心', aedDist: '200m',
      vol: '刘洋', volRole: '红十字急救员 · 物业',
      volCount: 12, resp: '3分50秒', eta: '2',
      resources: [
        { id: 'c-aed-1', type: 'aed', name: '阳光社区党群服务中心 · AED', meta: 'AED · 24 小时可取', dist: '200m', time: '3 分钟' },
        { id: 'c-vol-1', type: 'vol', name: '刘洋', meta: '红十字急救员 · 在线', dist: '150m', time: '2 分钟' },
        { id: 'c-clinic-1', type: 'clinic', name: '阳光社区卫生服务站', meta: '全科医生 王雪梅 · 值守中', dist: '600m', time: '5 分钟' }
      ]
    },
    campus: {
      key: 'campus', label: '校园', icon: 'book', place: '河北经贸大学', sub: '河北 · 石家庄 · 新华区 · 校园网',
      clinic: '河北经贸大学校医院急诊室', doctor: '陈志远', doctorRole: '急诊科医生 · 校医院',
      aed: '图书馆一层大厅', aedDist: '180m',
      vol: '林可', volRole: '校园急救队 · 大三',
      volCount: 23, resp: '2分40秒', eta: '2',
      resources: [
        { id: 'u-aed-1', type: 'aed', name: '图书馆一层大厅 · AED', meta: 'AED · 开放时间可取', dist: '180m', time: '2 分钟' },
        { id: 'u-vol-1', type: 'vol', name: '林可', meta: '校园急救队 · 在线', dist: '220m', time: '2 分钟' },
        { id: 'u-clinic-1', type: 'clinic', name: '河北经贸大学校医院急诊室', meta: '急诊科医生 陈志远 · 值守中', dist: '500m', time: '4 分钟' }
      ]
    }
  };

  const VEHICLES = {
    village: [
      { id: 'v1', name: '塔元庄 01 号', place: '塔元庄村', model: '智能急救巡逻车 · 纯电', battery: 86, status: 'patrol', zone: '村党群服务中心—塔元庄小学', pos: { x: 62, y: 36 }, range: 82, speed: '8–12 km/h', eta: '2', supplies: { aed: 1, oxygen: 1, bandage: 2, stretcher: 1, kit: 1 } },
      { id: 'v2', name: '塔元庄 02 号', place: '塔元庄村', model: '智能急救巡逻车 · 纯电', battery: 41, status: 'patrol', zone: '村东—卫生室', pos: { x: 32, y: 60 }, range: 76, speed: '8–12 km/h', eta: '3', supplies: { aed: 1, oxygen: 1, bandage: 2, stretcher: 1, kit: 1 } },
      { id: 'v3', name: '塔元庄 03 号', place: '塔元庄村', model: '智能急救巡逻车 · 纯电', battery: 32, status: 'charging', zone: '充电站 · 村党群服务中心后院', pos: { x: 16, y: 24 }, range: 0, speed: '—', eta: '4', supplies: { aed: 1, oxygen: 1, bandage: 1, stretcher: 1, kit: 1 } }
    ],
    community: [
      { id: 'c1', name: '阳光 01 号', place: '阳光社区', model: '智能急救巡逻车 · 纯电', battery: 78, status: 'patrol', zone: '南门—中心花园', pos: { x: 60, y: 38 }, range: 80, speed: '8–12 km/h', eta: '2', supplies: { aed: 1, oxygen: 1, bandage: 2, stretcher: 1, kit: 1 } },
      { id: 'c2', name: '阳光 02 号', place: '阳光社区', model: '智能急救巡逻车 · 纯电', battery: 36, status: 'charging', zone: '充电站 · 地下车库', pos: { x: 18, y: 24 }, range: 0, speed: '—', eta: '3', supplies: { aed: 1, oxygen: 1, bandage: 2, stretcher: 1, kit: 1 } }
    ],
    campus: [
      { id: 'u1', name: '经贸 01 号', place: '河北经贸大学', model: '智能急救巡逻车 · 纯电', battery: 92, status: 'patrol', zone: '图书馆—东区宿舍', pos: { x: 64, y: 32 }, range: 88, speed: '10–14 km/h', eta: '2', supplies: { aed: 1, oxygen: 1, bandage: 2, stretcher: 1, kit: 1 } },
      { id: 'u2', name: '经贸 02 号', place: '河北经贸大学', model: '智能急救巡逻车 · 纯电', battery: 64, status: 'patrol', zone: '操场—西教学楼', pos: { x: 34, y: 56 }, range: 72, speed: '10–14 km/h', eta: '3', supplies: { aed: 1, oxygen: 1, bandage: 2, stretcher: 1, kit: 1 } },
      { id: 'u3', name: '经贸 03 号', place: '河北经贸大学', model: '智能急救巡逻车 · 纯电', battery: 28, status: 'charging', zone: '充电站 · 校医院', pos: { x: 18, y: 24 }, range: 0, speed: '—', eta: '4', supplies: { aed: 1, oxygen: 1, bandage: 1, stretcher: 1, kit: 1 } }
    ]
  };

  const JURISDICTION = [
    { lv: 1, name: '平台总控（全国）', tag: '平台', place: '*' },
    { lv: 2, name: '河北省 · 石家庄市', tag: '市', place: '*' },
    { lv: 3, name: '正定县 · 正定镇', tag: '区县', place: '*' },
    { lv: 4, name: '塔元庄村', tag: '村级 · 机构', place: '塔元庄村' },
    { lv: 3, name: '裕华区 · 裕华路街道', tag: '区县', place: '*' },
    { lv: 4, name: '阳光社区', tag: '社区 · 机构', place: '阳光社区' },
    { lv: 3, name: '新华区 · 学府路片区', tag: '区县', place: '*' },
    { lv: 4, name: '河北经贸大学', tag: '校园 · 机构', place: '河北经贸大学' }
  ];

  const AEDS = {
    village: [
      { id: 'v-aed-1', name: '塔元庄村党群服务中心 AED', place: '塔元庄村', address: '正定镇塔元庄村党群服务中心一层大厅', dist: '450m', hours: '24 小时可取', manager: '王强 · 村委值班员', status: 'normal', lastCheck: '2026-11-28', electrode: '有效期至 2028-06', battery: '87%' },
      { id: 'v-aed-2', name: '塔元庄小学门卫室 AED', place: '塔元庄村', address: '塔元庄小学正门门卫室', dist: '1.2km', hours: '上学日 7:00–18:00', manager: '赵敏 · 校医', status: 'pending', lastCheck: '2026-10-30', electrode: '有效期至 2027-12', battery: '74%' }
    ],
    community: [
      { id: 'c-aed-1', name: '阳光社区党群服务中心 AED', place: '阳光社区', address: '裕华路街道阳光社区党群服务中心', dist: '200m', hours: '24 小时可取', manager: '刘洋 · 物业', status: 'normal', lastCheck: '2026-11-30', electrode: '有效期至 2028-03', battery: '91%' },
      { id: 'c-aed-2', name: '阳光社区地下车库 AED', place: '阳光社区', address: '地下车库 B1 电梯厅', dist: '350m', hours: '24 小时可取', manager: '刘洋 · 物业', status: 'pending', lastCheck: '2026-10-21', electrode: '有效期至 2027-09', battery: '68%' }
    ],
    campus: [
      { id: 'u-aed-1', name: '图书馆一层大厅 AED', place: '河北经贸大学', address: '图书馆一层大厅服务台旁', dist: '180m', hours: '开放时间可取', manager: '林可 · 校园急救队', status: 'normal', lastCheck: '2026-12-01', electrode: '有效期至 2028-09', battery: '95%' },
      { id: 'u-aed-2', name: '体育馆西门 AED', place: '河北经贸大学', address: '体育馆西门入口处', dist: '400m', hours: '开放时间可取', manager: '校医院设备科', status: 'pending', lastCheck: '2026-10-15', electrode: '有效期至 2027-07', battery: '62%' }
    ]
  };

  const VOLUNTEERS = {
    village: [
      { id: 'vol-v1', name: '张桂芳', place: '塔元庄村', level: '三星急救员', role: '持证急救员 · 邻里互助员', hours: 128, certs: '红十字救护员证 · AED', status: 'online', pending: false, dist: '300m' },
      { id: 'vol-v2', name: '李海峰', place: '塔元庄村', level: '二星急救员', role: '村委治保主任', hours: 76, certs: '红十字救护员证', status: 'online', pending: false, dist: '520m' },
      { id: 'vol-v3', name: '王秀英', place: '塔元庄村', level: '一星志愿者', role: '邻里互助员', hours: 18, certs: '待审核', status: 'offline', pending: true, dist: '860m' }
    ],
    community: [
      { id: 'vol-c1', name: '刘洋', place: '阳光社区', level: '三星急救员', role: '红十字急救员 · 物业', hours: 156, certs: '红十字救护员证 · AED', status: 'online', pending: false, dist: '150m' },
      { id: 'vol-c2', name: '周敏', place: '阳光社区', level: '二星急救员', role: '社区卫生站护士', hours: 92, certs: '护士执业证 · AED', status: 'online', pending: false, dist: '340m' },
      { id: 'vol-c3', name: '孙浩', place: '阳光社区', level: '一星志愿者', role: '楼栋长', hours: 24, certs: '待审核', status: 'offline', pending: true, dist: '610m' }
    ],
    campus: [
      { id: 'vol-u1', name: '林可', place: '河北经贸大学', level: '三星急救员', role: '校园急救队 · 大三', hours: 112, certs: '红十字救护员证 · AED', status: 'online', pending: false, dist: '220m' },
      { id: 'vol-u2', name: '高远', place: '河北经贸大学', level: '二星急救员', role: '校红十字会会长', hours: 84, certs: '红十字救护员证', status: 'online', pending: false, dist: '380m' },
      { id: 'vol-u3', name: '许晴', place: '河北经贸大学', level: '一星志愿者', role: '新生急救队', hours: 12, certs: '待审核', status: 'offline', pending: true, dist: '700m' }
    ]
  };

  const TASKS = {
    village: [
      { id: 'task-v1', title: '独居老人上门测血压', place: '塔元庄村', time: '今天 15:00–15:30', need: '1 人 · 0.5 小时', hours: 0.5, dist: '300m', status: 'open' },
      { id: 'task-v2', title: '村小学急救课助教', place: '塔元庄村', time: '明天 09:00–10:30', need: '2 人 · 1.5 小时', hours: 1.5, dist: '800m', status: 'open' },
      { id: 'task-v3', title: '党群服务中心 AED 月度巡检', place: '塔元庄村', time: '本周内完成', need: '1 人 · 0.5 小时', hours: 0.5, dist: '450m', status: 'open' }
    ],
    community: [
      { id: 'task-c1', title: '社区运动会急救保障', place: '阳光社区', time: '周六 08:30–11:30', need: '2 人 · 3 小时', hours: 3, dist: '200m', status: 'open' },
      { id: 'task-c2', title: '独居老人探访与用药提醒', place: '阳光社区', time: '今天 16:00–16:40', need: '1 人 · 0.7 小时', hours: 0.7, dist: '350m', status: 'open' }
    ],
    campus: [
      { id: 'task-u1', title: '校园夜跑急救保障', place: '河北经贸大学', time: '周五 19:00–21:00', need: '3 人 · 2 小时', hours: 2, dist: '400m', status: 'open' },
      { id: 'task-u2', title: '新生 CPR 培训助教', place: '河北经贸大学', time: '周日 14:00–16:00', need: '2 人 · 2 小时', hours: 2, dist: '500m', status: 'open' }
    ]
  };

  window.JJ_DATA = {
    scenarios: SCENARIOS,
    vehicles: VEHICLES,
    jurisdiction: JURISDICTION,
    aeds: AEDS,
    volunteers: VOLUNTEERS,
    tasks: TASKS,
    legalVersion: '1.1',
    selfVolunteer: {
      name: '陈小满', level: '二星急救员', hours: 12.5,
      certs: ['红十字救护员证', 'AED 操作认证'], stars: 2
    }
  };
})();
