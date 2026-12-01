import { describeFailure, reportFailure } from '../../src/connector/script-failure';

describe('connector script failures', () => {
  it('lists every configuration problem under the message', () => {
    const error = Object.assign(new Error('Invalid channel configuration, please check your configuration.'), {
      errors: [
        { code: 'InvalidEnvironmentVariable', message: 'SENDER_EMAIL_ADDRESS is required' },
        { code: 'InvalidEnvironmentVariable', message: 'TWILIO_API_KEY_SID must match SK followed by 32 hex characters' },
      ],
    });
    expect(describeFailure(error)).toBe(
      'Invalid channel configuration, please check your configuration.\n' +
        '- SENDER_EMAIL_ADDRESS is required\n' +
        '- TWILIO_API_KEY_SID must match SK followed by 32 hex characters'
    );
  });

  it('copes with errors that are not Error objects', () => {
    expect(describeFailure('boom')).toBe('boom');
    expect(describeFailure(undefined)).toBe('undefined');
  });

  it('writes the failure to standard output, where Connect shows it, and sets the exit code', () => {
    const out = jest.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const err = jest.spyOn(process.stderr, 'write').mockImplementation(() => true);
    reportFailure('Post-deploy', new Error('SendGrid credential check failed (HTTP 401)'));
    expect(out).toHaveBeenCalledWith('Post-deploy failed: SendGrid credential check failed (HTTP 401)\n');
    expect(err).toHaveBeenCalled();
    expect(process.exitCode).toBe(1);
    process.exitCode = 0;
    out.mockRestore();
    err.mockRestore();
  });
});
