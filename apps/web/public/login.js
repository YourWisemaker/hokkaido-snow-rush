// Google sends players of the PlayerTwo version here, in a window of its own. The login goes to that game and to nobody else.
const back = new URLSearchParams(location.hash.slice(1));
history.replaceState(null, '', location.pathname);
if (window.opener && back.get('state')) {
  window.opener.postMessage({ state: back.get('state'), login: back.get('id_token') }, 'https://hokkaido-snow-rush.playertwo.cc');
  window.close();
} else document.querySelector('p').textContent = 'The login could not get back to the game. Close this window and use a transfer code there, under Settings.';
