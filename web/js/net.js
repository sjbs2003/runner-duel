// The connection to the match server (the same address that served the page).
export function connect(onMessage, onClose) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/play`);
    socket.onmessage = event => onMessage(JSON.parse(event.data));
    socket.onerror = () => reject(new Error('No server'));
    socket.onclose = () => onClose();
    socket.onopen = () => resolve((type, data = {}) => {
      if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type, ...data }));
    });
  });
}
