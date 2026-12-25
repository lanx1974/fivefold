// The suite: every game, in hub order. One place to switch a game or the hub on.
//   brand    the name players see in shared screens and on the home screen.
//   hubLive  false: the address of the suite opens Fivefold directly, as it always has. Add ?hub to preview the hub.
//   live     false: the game shows on the hub as "Soon" and can't be opened.
const SUITE = {
  brand: 'Elevenses',
  hubLive: true,
  version: 105, nudgeLive: true,   // the daily puzzle nudge's switch (its database part went live with v103)
  games: [
    { id: 'fivefold', name: 'Fivefold', blurb: 'Guess the word in six', live: true },
    { id: 'groups', name: 'Four',   // shown as Four; its id stays 'groups' so everyone's scores and results carry on
      blurb: 'Four groups of four', live: true },
    { id: 'search', name: 'Search', blurb: 'Find the theme words', live: true },
    { id: 'logic', name: 'Logic', blurb: 'Fill the grid, find the picture', live: true },
    { id: 'path', name: 'Path', blurb: 'One line, every square', live: true },
  ],
};
