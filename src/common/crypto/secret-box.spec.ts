import { SecretBox } from './secret-box.js';

describe('SecretBox', () => {
  const box = new SecretBox(Buffer.alloc(32, 1));
  const content = { token: 'visible-token' };

  it('should return the content when the owner is the same', () => {
    const sealed = box.seal(content, 'session-a');
    expect(Buffer.from(sealed, 'base64').toString()).not.toContain('visible');
    expect(box.open(sealed, 'session-a')).toEqual(content);
  });

  it('should return nothing when the content belongs to another owner', () => {
    expect(box.open(box.seal(content, 'session-a'), 'session-b')).toBeNull();
  });

  it('should return nothing when the content or the key changed', () => {
    const sealed = box.seal(content, 'session-a');
    const changed = Buffer.from(sealed, 'base64');
    changed[changed.length - 1]! ^= 1;
    const other = new SecretBox(Buffer.alloc(32, 2));
    expect(box.open(changed.toString('base64'), 'session-a')).toBeNull();
    expect(other.open(sealed, 'session-a')).toBeNull();
    expect(box.open('', 'session-a')).toBeNull();
  });
});
