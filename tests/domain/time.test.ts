import { formatTime, parseTime } from '@/domain/time';

describe('time', () => {
  it('parses typed clock times', () => {
    expect(parseTime('21:00')).toEqual({ hour: 21, minute: 0 });
    expect(parseTime(' 9.30 ')).toEqual({ hour: 9, minute: 30 });
    expect(parseTime('24:00')).toBeNull();
    expect(parseTime('21:60')).toBeNull();
    expect(parseTime('seara')).toBeNull();
  });

  it('formats with two digits', () => {
    expect(formatTime({ hour: 9, minute: 5 })).toBe('09:05');
  });
});
