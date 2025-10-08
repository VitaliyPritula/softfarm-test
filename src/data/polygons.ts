// приклад структури — вставляй свій JSON сюди
export const POLYGONS = [
  {
    id: 'poly-1',
    name: 'Field A',
    properties: { some: 'value' },
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [30.5, 50.5],
          [30.6, 50.5],
          [30.6, 50.6],
          [30.5, 50.6],
          [30.5, 50.5]
        ]
      ]
    }
  },
  // ...
];
