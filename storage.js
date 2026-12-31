// 기록을 이 브라우저의 localStorage에 저장합니다. 서버로 보내는 데이터는 없습니다.
const PREFIX = 'hatbanjang/';
const listeners = {};

function snapshot(name) {
  const docs = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key.startsWith(PREFIX + name + '/')) continue;
    try {
      const value = JSON.parse(localStorage.getItem(key));
      docs.push({id: key.slice((PREFIX + name + '/').length), data: () => value});
    } catch { console.warn('읽을 수 없는 기록:', key); }
  }
  return {docs, empty: !docs.length, metadata: {fromCache: false}};
}

// 다른 탭에서 바꾼 내용을 반영
addEventListener('storage', e => {
  for (const name in listeners) if (!e.key || e.key.startsWith(PREFIX + name + '/')) listeners[name](snapshot(name));
});

export const store = {
  collection: name => ({onSnapshot(next) { listeners[name] = next; next(snapshot(name)); }}),
  doc: path => ({
    async set(data) { localStorage.setItem(PREFIX + path, JSON.stringify(data)); },
    async delete() { localStorage.removeItem(PREFIX + path); },
  }),
};

// 저장 공간이 부족할 때 브라우저가 기록을 먼저 지우지 않도록 요청
export const keep = () => navigator.storage?.persist?.().catch(() => false);
