// The suite: every game, in hub order. One place to switch a game or the hub on.
//   brand    the name players see in shared screens and on the home screen. Becomes 'Elevenses' when the hub launches.
//   hubLive  false: the address of the suite opens Fivefold directly, as it always has. Add ?hub to preview the hub.
//   live     false: the game shows on the hub as "Soon" and can't be opened.
const SUITE = {
  brand: 'Fivefold',
  hubLive: false,
  version: 19,
  games: [
    { id: 'fivefold', name: 'Fivefold', blurb: 'Guess the word in six', live: true },
    { id: 'groups', name: 'Groups', blurb: 'Four groups of four', live: false },
    { id: 'search', name: 'Search', blurb: 'Find the theme words', live: false },
    { id: 'logic', name: 'Logic', blurb: 'Fill the grid, find the picture', live: false },
    { id: 'path', name: 'Path', blurb: 'One line, every square', live: false },
  ],
};
