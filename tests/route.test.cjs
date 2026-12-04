// Көлік AI routing (js/route.js) on the offline demo network and a small synthetic network.
const test = require('node:test'); const assert = require('node:assert/strict');
require('../js/engine.js'); require('../js/data.js'); require('../js/route.js');
const E = globalThis.QEngine, R = globalThis.QRoute, D = globalThis.QData.demo(316800);
const A = E.mergeA({});
const segs = (mode, closures = []) => E.traffic(D, [], { trafficMode: mode, closures }, A, 1).segs;

test('demo network is connected at street crossings', () => {
  const net = R.build(D);
  assert.ok(net.nodes.length > 100); assert.equal(net.coverage.share, 1);
  assert.ok(net.nodes.some((n) => n.out.length >= 4), 'crossings exist');
});
test('fastest route is never slower than the shortest-distance route under the same conditions', () => {
  const net = R.build(D);
  for (const [a, b] of [[[-5000, 0], [5000, 4500]], [[-3900, 2500], [7500, -2000]], [[0, -3500], [-4000, 3800]]]) {
    for (const m of ['morning', 'offpeak']) {
      const r = R.trip(net, a, b, segs(m)); assert.ok(r.ok, JSON.stringify(r));
      assert.ok(r.fast.time <= r.short.time + 1e-6); assert.ok(r.short.len <= r.fast.len + 1e-6);
      if (r.differs) assert.ok(Math.abs(r.saved - (r.short.time - r.fast.time)) < 1e-6 && r.saved > 0);
    }
  }
});
test('peak conditions make the same trip slower than off-peak', () => {
  const net = R.build(D), a = [-5000, 0], b = [5000, 4500];
  assert.ok(R.trip(net, a, b, segs('morning')).fast.time > R.trip(net, a, b, segs('offpeak')).fast.time);
});
test('demo trip: congestion matters (time saved vs shortest in the peak)', () => {
  const net = R.build(D), d = R.demoTrip(net, segs('morning'), segs('offpeak'));
  assert.ok(d && d.savedPeak > 45);
  const r = R.trip(net, d.a, d.b, segs('morning')); assert.ok(r.ok && r.differs && r.saved > 45);
});
test('no-route cases: far point, same junction, cut off by closures', () => {
  const net = R.build(D);
  assert.equal(R.trip(net, [30000, 30000], [0, 0], segs('morning')).reason, 'outside');
  assert.equal(R.trip(net, [0, 0], [3, 3], segs('morning')).reason, 'same');
  const b = [5000, 4600], s = R.snap(net, b), ids = new Set(); net.arcs.forEach((e) => { if (e.from === s.node || e.to === s.node) ids.add(e.road); });
  assert.equal(R.trip(net, [-5000, 0], b, segs('morning', [...ids])).reason, 'unreachable');
});
test('one-way streets are respected', () => {
  const ll = (x, y) => E.toLL(x, y);
  const road = (id, pts, ow) => ({ id, name: id, cls: 'secondary', oneway: ow, coords: pts.map((p) => ll(...p)), xy: pts });
  // square block: the direct street A→B is one-way B→A, so A→B must go round the block
  const Dn = { mode: 'osm', roads: [road('direct', [[0, 0], [1000, 0]], -1), road('n1', [[0, 0], [0, 600]], 0), road('n2', [[0, 600], [1000, 600]], 0), road('n3', [[1000, 600], [1000, 0]], 0)] };
  const net = R.build(Dn), cond = [];
  const ab = R.trip(net, [0, 0], [1000, 0], cond), ba = R.trip(net, [1000, 0], [0, 0], cond);
  assert.ok(ab.ok && Math.round(ab.fast.len) === 2200, String(ab.fast && ab.fast.len));
  assert.ok(ba.ok && Math.round(ba.fast.len) === 1000);
});
test('a proposed bridge joins the network and can shorten a cross-river trip', () => {
  const a = [2600, -3600], b = [2450, -900], ll = (q) => E.toLL(q[0], q[1]);
  const base = R.trip(R.build(D), a, b, segs('offpeak'));
  const ex = [{ id: 'new-t1', name: 'Test bridge', cls: 'primary', coords: [ll([2600, -3100]), ll([2600, -600])] }];
  const net = R.build(D, ex), r = R.trip(net, a, b, segs('offpeak'));
  assert.ok(base.ok && r.ok);
  assert.ok(net.nodes.some((n) => n.prop), 'bridge nodes added');
  assert.ok(r.fast.time < base.fast.time, `with bridge ${r.fast.time} vs ${base.fast.time}`);
  assert.ok(r.fast.arcs.some((i) => net.arcs[i].road === 'new-t1'), 'route uses the bridge');
});
