// Ops batch 1 (Dec 29): the provisional selling figures are private and stay OUT of this public repository
// (owner rule, Dec 29). This test knows only fingerprints (SHA-256) of the figures and of simple multiples of the
// retail figure, so it does not contain them. It fails if any of them appears in a text file of the repository.
// If you need a price in a test or an example, use a clearly made-up round number. Node only; reads files.

const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..', '..');
test.beforeEach(({}, ti) => { test.skip(ti.project.name !== 'desktop', 'file scan; run once'); });

const BLOCKED = new Set(["ab838056d2196ef0c9335b94aadaf0050b6bd020cc0f0085262f2971328b2131","e05b37203f615d965b0a3ff4d4619bfd3a62ed176d07b471c7423264b861cd88","3aef1a843b0ca62186370e6a96bf5386c9b432bcba34a18f8f7af7d3ec291356","2ea864892dc9b543d187f7f8056ce12c9e0ae787ac85331ed159e75d464e2ab8","f61df32e921a60a5ead62a235d322b8a4ab8e108912c617b43f9468df6ddc8f2","ca00d9d452005bc8251326ee37536715e1e369a01430b60959234d6a52978878","f2e45393302156fb6e43bc64c74b98a9a31e7d1e0472094abe445cece14dd85a","59ab8f344f15e3b2c2630532409f0203bcdfb3b12cfa58d3108ee57e767819f9","aa81f47f0518aa4ead6035d0b8cd78f70aaa1dde08f214df789a6f41a7fa72cc","184917af5544c6277c92b27b6eb8ed6e3a6f3aa051f5571e37352def70fcb788","7916027151a5b1a4ef873780833da782bf389f5d07b949edf548c386a64d08d4","892448a85bd912f4b9b5bf6fb9f10043ce3e9b3c2b8777f396db536f912d8133","3ebb3c812d1bd279e9de63b0eaf79e4990fd4bf8942ce1be3cd3e13ff0cc3c29","256d5e9b6c7e3e64575a8dbcc005c2a715f57d515a0516ba7ae97becef321e83","5cce6d325dba682e05795da162b44793f02906f5ab59212ee2f4b6b1569edcf2","b65d4d946090573bdd59c1244f78cd4c9f72c4cc18061e6eabe822d20e9eef42","067d3bd63cba97f93c588504f4715e87534fd8f65adcbc3d5d6e87de3d1de219","dbae0eb000ba69e4ae8d1071b95070db05befe7acde49ba5de9298e2ac6f18f8","ebbb8639c8e55e9dc9c46991805e5ecd4d6c38fb8b1d807beea5e33acc385e01","08e1b4292085f07c31aae3cab0aac395ffc01b7b0d68d098762cf7eb23729c7b","9190873c37ed7e5bb36f79caedc130e67bcca9cb39cf544d01d335b798d7601f","88a74d551393d5242d4361c32babf90fc72872066629f8101faa5a6410b499c1","878c29ed55889c986561d7eadd15b156d9e82414c99eb81853420840e48dbfd2","230ac1314243025d7fee6356296fafccdd9a4e20a06dcaf3659fa21c2e4f1e8b","2086fa128915bd83de0ae6bd53a7b145292abea99a9b61ad0396f85b1f69f483","d9ecea67f87a550f8ac5e54292e6f9b78851e02ef6a83f1d21de681b7299455e","4638abaf2ca5f15ee36b6682addc0ad00e6704bbfdcd89b944df98f708fef707","5d1531cd117488dab2429b2752740a0b692663219c37011e0b5c741a3864f948","3ca21f6cbbfce2c778efe440636bca9008d456e1e000e7170ed6b6ef05aeb81c","ec655c994324506aca4bcce72660d9dbad6aeb78146e87103d661c2c87e84799","5a16167dbf194e3bfefd10e4b70e6c22ce946f8626f8a73c4587bce09471c349","357dae4c39b96058ba7cc4b048d65cb5446bf804851796ff892203448e350b2f","4b66d10fd7b2d83e5e1f2ce7c8a2af9b5250803047b84e6c0119516877dc1c3e"]);
const SKIP = new Set(['node_modules', '.git', 'test-results', 'playwright-report']);
const EXT = new Set(['.md', '.js', '.mjs', '.sh', '.sql', '.json', '.html', '.css', '.txt', '.csv', '.py', '.ts']);
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => SKIP.has(e.name) ? [] : e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);

test('no private selling figure (or simple multiple of one) appears in any text file', () => {
  const hits = [];
  for (const f of walk(ROOT)) {
    if (!EXT.has(path.extname(f)) || f.endsWith('package-lock.json')) continue;
    const text = fs.readFileSync(f, 'utf8');
    for (const m of text.matchAll(/(?<![\d.])\d{1,5}\.\d{2}(?!\d)/g)) {
      if (BLOCKED.has(crypto.createHash('sha256').update(m[0]).digest('hex'))) hits.push(path.relative(ROOT, f) + ' (a blocked figure)');
    }
  }
  expect([...new Set(hits)], 'remove the figure and use a made-up round number').toEqual([]);
});
