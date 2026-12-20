import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { variables } from '../../test/support/variables.js';

const SECRETS = ['AUTH_CLIENT_SECRET', 'SESSION_SECRET'];

function namesIn(file: string): string[] {
  return Object.keys(parseEnv(readFileSync(file, 'utf8')));
}

describe('deployment variables', () => {
  it.each(['dev', 'e2e', 'prod'])(
    'should define each variable once, without the secrets, in %s',
    (environment) => {
      const defined = [
        ...namesIn('k8s/common.env'),
        ...namesIn(`k8s/${environment}.env`),
      ];
      const expected = Object.keys(variables).filter(
        (name) => !SECRETS.includes(name),
      );
      expect(defined.sort()).toEqual(expected.sort());
    },
  );

  it('should list every variable in the local example', () => {
    expect(namesIn('.env.example').sort()).toEqual(
      Object.keys(variables).sort(),
    );
  });
});
