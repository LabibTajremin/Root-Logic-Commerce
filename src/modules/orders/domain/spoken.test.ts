import { describe, expect, it } from 'vitest'
import { spokenName, spokenPhone } from './spoken'

describe('spokenName', () => {
  it('keeps just the name', () => {
    expect(spokenName('my name is Rahim Uddin.')).toBe('Rahim Uddin')
    expect(spokenName('Name: Karim')).toBe('Karim')
    expect(spokenName('আমার নাম হলো রহিম উদ্দিন।')).toBe('রহিম উদ্দিন')
    expect(spokenName('  Nusrat Jahan ')).toBe('Nusrat Jahan')
  })
})

describe('spokenPhone', () => {
  it('keeps the digits, in any form they come', () => {
    expect(spokenPhone('01711 000 123')).toBe('01711000123')
    expect(spokenPhone('০১৭১১-০০০১২৩')).toBe('01711000123')
    expect(spokenPhone('zero one seven one one zero zero zero one two three')).toBe('01711000123')
    expect(spokenPhone('শূন্য এক সাত এক এক শূন্য শূন্য শূন্য এক দুই তিন')).toBe('01711000123')
    expect(spokenPhone('+880 1711 000123')).toBe('01711000123')
    expect(spokenPhone('8801711000123')).toBe('01711000123')
  })
})
