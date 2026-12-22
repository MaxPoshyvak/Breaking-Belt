import { expect, test } from 'bun:test';
import { completeEnv } from './env-file';

const counter = () => {
    let next = 0;
    return () => `random${++next}`;
};

test('a new file is the example with random secrets, shared between the apps', () => {
    const [backend, frontend] = completeEnv(
        [
            { text: '', example: '# Port\nPORT=4000\nSERVER_SECRET=\nJWT_SECRET=\n' },
            { text: '', example: 'AUTH_SECRET=\nSERVER_SECRET=\n' },
        ],
        counter(),
    );
    expect(backend).toBe('# Port\nPORT=4000\nSERVER_SECRET=random1\nJWT_SECRET=random2\n');
    expect(frontend).toBe('AUTH_SECRET=random3\nSERVER_SECRET=random1\n');
});

test('an old file keeps its values and gets only what is new', () => {
    const [backend, frontend] = completeEnv(
        [
            { text: 'PORT=5000\n', example: 'PORT=4000\nSERVER_SECRET=\n' },
            { text: 'SERVER_SECRET=mine', example: 'SERVER_SECRET=\n' },
        ],
        counter(),
    );
    expect(backend).toBe('PORT=5000\nSERVER_SECRET=mine\n');
    expect(frontend).toBe('SERVER_SECRET=mine');
});

test('keys of sign-in providers are never made up, only copied to the other app', () => {
    const example = 'GITHUB_CLIENT_ID=\nGITHUB_CLIENT_SECRET=\n';
    expect(completeEnv([{ text: '', example }], counter())).toEqual([example]);
    const mine = 'GITHUB_CLIENT_ID=my-app\nGITHUB_CLIENT_SECRET=my-secret\n';
    const [backend, frontend] = completeEnv([{ text: example, example }, { text: mine, example }], counter());
    expect(backend).toBe(mine);
    expect(frontend).toBe(mine);
});

test('a second run changes nothing', () => {
    const example = 'PORT=4000\nJWT_SECRET=\n';
    const [text] = completeEnv([{ text: 'PORT=1\n', example }]);
    expect(completeEnv([{ text: text!, example }])).toEqual([text!]);
});
