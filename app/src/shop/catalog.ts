// Everything in the shop. Prices follow the subscription peg (1,500 points ≈ £1.49 ≈ one month), so spending in the
// shop really does put off a free month. Fixed prices only: no random boxes or anything like gambling.
// All animal food is plant- or insect-based (no pork products, no alcohol).

export type Section = 'food' | 'tree' | 'piece' | 'extra'

export interface ShopItem {
  id: string
  section: Section
  name: string
  emoji: string
  price: number
  /** one line on what it does */
  blurb: string
  /** food: how many feeds one bag gives */
  feeds?: number
  /** food: which garden species it brings (ids from the garden cast); pieces: who they attract */
  species?: string[]
  /** helpers: the most she can hold */
  max?: number
}

export const FOODS: ShopItem[] = [
  { id: 'food-carrots', section: 'food', name: 'Carrot bunch', emoji: '🥕', price: 20, feeds: 5, species: ['rabbit', 'horse'], blurb: 'Rabbits and horses love them.' },
  { id: 'food-seeds', section: 'food', name: 'Mixed seeds', emoji: '🌻', price: 15, feeds: 5, species: ['sparrow', 'robin', 'dove', 'bluebird', 'chipmunk', 'mouse'], blurb: 'For the little birds, the chipmunk and the mouse.' },
  { id: 'food-nuts', section: 'food', name: 'Nuts', emoji: '🌰', price: 20, feeds: 5, species: ['squirrel', 'crow', 'chipmunk'], blurb: 'The squirrel buries some for later.' },
  { id: 'food-mealworms', section: 'food', name: 'Mealworms', emoji: '🪱', price: 25, feeds: 5, species: ['hedgehog', 'robin', 'toad'], blurb: "A hedgehog's favourite." },
  { id: 'food-apples', section: 'food', name: 'Apples', emoji: '🍎', price: 25, feeds: 5, species: ['deer', 'horse', 'donkey'], blurb: 'Brings deer, horses and the donkey.' },
  { id: 'food-grain', section: 'food', name: 'Grain', emoji: '🌾', price: 15, feeds: 5, species: ['duck', 'swan', 'sheep', 'goat'], blurb: 'Ducks dabble for it, sheep and goats nibble it.' },
  { id: 'food-hay', section: 'food', name: 'Hay bale', emoji: '🟨', price: 30, feeds: 5, species: ['cow', 'goat', 'donkey', 'camel'], blurb: 'For the big grazers on the far meadow.' },
  { id: 'food-greens', section: 'food', name: 'Lettuce and dandelions', emoji: '🥬', price: 15, feeds: 5, species: ['tortoise', 'snail', 'caterpillar'], blurb: 'Slow and steady eaters.' },
  { id: 'food-nectar', section: 'food', name: 'Nectar flowers', emoji: '🌺', price: 30, feeds: 5, species: ['honeybee', 'bumblebee', 'swallowtail', 'hummingbird'], blurb: 'Bees, butterflies and the hummingbird.' },
  { id: 'food-fish', section: 'food', name: 'Fish flakes', emoji: '🐟', price: 15, feeds: 5, species: ['fish', 'turtle', 'heron', 'kingfisher'], blurb: 'Sprinkled on the pond.' },
  { id: 'food-nova', section: 'food', name: "Nova's treats", emoji: '🐾', price: 20, feeds: 5, species: ['nova'], blurb: 'Nova comes running.' },
  { id: 'food-lick', section: 'food', name: 'Mineral lick', emoji: '🧂', price: 30, feeds: 5, species: ['deer', 'sheep', 'elephant'], blurb: 'Lasts a long time; big animals visit.' },
  { id: 'food-berries', section: 'food', name: 'Wild berries', emoji: '🫐', price: 25, feeds: 5, species: ['bluebird', 'mouse'], blurb: 'Juicy and dark. The bluebird and the mouse.' },
  { id: 'food-sunflower', section: 'food', name: 'Sunflower head', emoji: '🌼', price: 30, feeds: 5, species: ['squirrel', 'chipmunk'], blurb: 'A whole head of seeds on a stick.' },
  { id: 'food-clover', section: 'food', name: 'Clover patch', emoji: '☘️', price: 15, feeds: 5, species: ['rabbit', 'tortoise'], blurb: 'Sweet clover for slow lazy days.' },
  { id: 'food-peas', section: 'food', name: 'Peas', emoji: '🫛', price: 20, feeds: 5, species: ['duck', 'swan'], blurb: 'Floats on the pond. Better than bread.' },
  { id: 'food-pumpkin', section: 'food', name: 'Pumpkin pieces', emoji: '🎃', price: 30, feeds: 5, species: ['deer', 'squirrel'], blurb: 'Sweet orange chunks.' },
  { id: 'food-seedcake', section: 'food', name: 'Seed cake', emoji: '🧱', price: 35, feeds: 5, species: ['woodpecker', 'robin'], blurb: 'Seeds pressed with dried fruit. Hung on the fence.' },
  { id: 'food-crickets', section: 'food', name: 'Dried crickets', emoji: '🦗', price: 25, feeds: 5, species: ['lizard', 'hedgehog'], blurb: 'Crunchy. The lizard comes out to sun.' },
]

export const TREES: ShopItem[] = [
  { id: 'tree-orange', section: 'tree', name: 'Orange tree', emoji: '🍊', price: 300, blurb: 'Glossy leaves and bright oranges.' },
  { id: 'tree-lemon', section: 'tree', name: 'Lemon tree', emoji: '🍋', price: 300, blurb: 'Sunny lemons all summer.' },
  { id: 'tree-pear', section: 'tree', name: 'Pear tree', emoji: '🍐', price: 300, blurb: 'White blossom, then pears.' },
  { id: 'tree-pomegranate', section: 'tree', name: 'Pomegranate', emoji: '🔴', price: 400, blurb: 'Red flowers, then jewel-like fruit.' },
  { id: 'tree-fig', section: 'tree', name: 'Fig tree', emoji: '🟣', price: 400, blurb: 'Big leaves and purple figs.' },
  { id: 'tree-olive', section: 'tree', name: 'Olive tree', emoji: '🫒', price: 500, blurb: 'Silver-green and ancient-looking.' },
  { id: 'tree-maple', section: 'tree', name: 'Japanese maple', emoji: '🍁', price: 500, blurb: 'Turns fiery red in autumn.' },
  { id: 'tree-bonsai', section: 'tree', name: 'Bonsai', emoji: '🪴', price: 450, blurb: 'A tiny old tree on a stone by the pond.' },
  { id: 'tree-cherry', section: 'tree', name: 'Cherry blossom', emoji: '🌸', price: 600, blurb: 'Clouds of pink in spring; petals drift down.' },
  { id: 'tree-willow', section: 'tree', name: 'Weeping willow', emoji: '🌿', price: 600, blurb: 'Hangs its branches over the pond.' },
  { id: 'tree-palm', section: 'tree', name: 'Date palm', emoji: '🌴', price: 700, blurb: 'Tall and proud, with hanging dates.' },
]

export const PIECES: ShopItem[] = [
  { id: 'piece-feeder', section: 'piece', name: 'Bird feeder', emoji: '🏠', price: 250, species: ['sparrow', 'robin', 'bluebird', 'dove'], blurb: 'More birds visit.' },
  { id: 'piece-bath', section: 'piece', name: 'Bird bath', emoji: '⛲', price: 250, species: ['sparrow', 'robin', 'dove'], blurb: 'Birds splash and bathe.' },
  { id: 'piece-beehotel', section: 'piece', name: 'Bee hotel', emoji: '🐝', price: 200, species: ['honeybee', 'bumblebee'], blurb: 'More bees.' },
  { id: 'piece-flowers', section: 'piece', name: 'Flower bed', emoji: '🌷', price: 150, species: ['swallowtail', 'honeybee'], blurb: 'Tulips, lavender and sunflowers bring butterflies.' },
  { id: 'piece-lilies', section: 'piece', name: 'Lily pads', emoji: '🪷', price: 150, species: ['frog', 'dragonfly'], blurb: 'Frogs sit on them.' },
  { id: 'piece-stones', section: 'piece', name: 'Stepping stones', emoji: '🪨', price: 100, blurb: 'A path across the grass.' },
  { id: 'piece-lanterns', section: 'piece', name: 'Lanterns', emoji: '🏮', price: 200, blurb: 'A warm glow at night.' },
  { id: 'piece-hoghouse', section: 'piece', name: 'Hedgehog house', emoji: '🛖', price: 200, species: ['hedgehog'], blurb: 'A cosy home under the hedge.' },
  { id: 'piece-cushion', section: 'piece', name: "Nova's cushion", emoji: '🛋️', price: 150, species: ['nova'], blurb: 'Nova naps on it.' },
  { id: 'piece-garland', section: 'piece', name: 'Eid lantern garland', emoji: '✨', price: 250, species: ['sparrow'], blurb: 'Little lanterns along the fence. They glow at night.' },
  { id: 'piece-crescent', section: 'piece', name: 'Ramadan crescent', emoji: '🌙', price: 300, species: ['owl'], blurb: 'A lit crescent and star. The owl perches on it.' },
  { id: 'piece-logpile', section: 'piece', name: 'Log pile', emoji: '🪵', price: 120, species: ['beetle', 'ladybird'], blurb: 'A cosy home for beetles and bugs.' },
  { id: 'piece-butterflies', section: 'piece', name: 'Butterfly house', emoji: '🦋', price: 220, species: ['painted butterfly'], blurb: 'Butterflies rest inside and flutter out.' },
  { id: 'piece-dovecote', section: 'piece', name: 'Dovecote', emoji: '🕊️', price: 350, species: ['dove'], blurb: 'Doves live in it and coo on the ledge.' },
]

export const EXTRAS: ShopItem[] = [
  { id: 'extra-freeze', section: 'extra', name: 'Streak freeze', emoji: '❄️', price: 200, max: 2, blurb: 'Keeps your streak if you miss one day. Hold up to 2.' },
  { id: 'extra-bell', section: 'extra', name: "Nova's bell collar", emoji: '🔔', price: 120, max: 1, blurb: 'A little bell for Nova.' },
  { id: 'extra-bow', section: 'extra', name: "Nova's bow", emoji: '🎀', price: 120, max: 1, blurb: 'A pink bow for Nova.' },
]

export const CATALOG: ShopItem[] = [...FOODS, ...TREES, ...PIECES, ...EXTRAS]
export const ITEM = Object.fromEntries(CATALOG.map((i) => [i.id, i])) as Record<string, ShopItem>

export const SECTIONS: { id: Section; label: string; emoji: string; note: string }[] = [
  { id: 'food', label: 'Food', emoji: '🧺', note: 'Feed the animals from the 🧺 button on your garden. Feeding the same animal on different days makes it stay, and it brings its family.' },
  { id: 'tree', label: 'Trees', emoji: '🌳', note: 'Plant a special tree in one of six spots. It grows a little with every daily set you finish.' },
  { id: 'piece', label: 'Garden', emoji: '🏡', note: 'Pieces for your garden. Some attract more visitors.' },
  { id: 'extra', label: 'Extras', emoji: '✨', note: 'Helpers and treats.' },
]

/** Which foods a species likes (for the Garden Journal). */
export const foodsFor = (species: string) => FOODS.filter((f) => f.species?.includes(species))
