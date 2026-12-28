import { parseServerUrl } from '../server-url';

test.each([
  ['192.168.1.20', 'http://192.168.1.20:4000'],
  [' 192.168.1.20:5000/ ', 'http://192.168.1.20:5000'],
  ['http://10.0.2.2:4000', 'http://10.0.2.2:4000'],
  ['mi-mac.local', 'http://mi-mac.local:4000'],
  ['orderflow.ejemplo.com', 'https://orderflow.ejemplo.com'],
  ['HTTPS://Orderflow.ejemplo.com/api/', 'https://orderflow.ejemplo.com/api'],
])('completa %s', (input, expected) => {
  expect(parseServerUrl(input)).toBe(expected);
});

test.each(['', 'hola', 'dos palabras', '192.168.1', '192.168.1.999', '192.168.1.20:99999', 'ftp://10.0.0.1', 'https://'])(
  'rechaza "%s"',
  (input) => {
    expect(parseServerUrl(input)).toBeNull();
  },
);
