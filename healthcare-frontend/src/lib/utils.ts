import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function parseFrequencyToCheckboxes(input: string | any) {
  let frequency = '';
  let duration = '';
  let instructions = '';
  let timeOfDay = '';
  let foodTiming = '';

  if (typeof input === 'object' && input !== null) {
    frequency = input.frequency || '';
    duration = input.duration || '';
    instructions = input.instructions || '';
    timeOfDay = input.time_of_day || '';
    foodTiming = input.food_timing || '';
  } else {
    frequency = String(input || '');
  }

  const norm = `${frequency} ${duration} ${instructions} ${timeOfDay} ${foodTiming}`.toLowerCase().trim();

  const checkboxes = {
    as_needed: false,
    evening_after: false,
    morning_after: false,
    evening_before: false,
    morning_before: false,
    afternoon_after: false,
    afternoon_before: false
  };

  if (
    norm.includes('as needed') ||
    norm.includes('sos') ||
    norm.includes('prn') ||
    norm.includes('if fever') ||
    norm.includes('when needed') ||
    norm.includes('only if') ||
    norm.includes('as directed')
  ) {
    checkboxes.as_needed = true;
  }

  // Parse pattern like 1-0-1 or 1-1-1
  if (/^[0-1]-[0-1]-[0-1]$/.test(frequency.toLowerCase().trim())) {
    const parts = frequency.toLowerCase().trim().split('-');
    if (parts[0] === '1') checkboxes.morning_after = true;
    if (parts[1] === '1') checkboxes.afternoon_after = true;
    if (parts[2] === '1') checkboxes.evening_after = true;
    return checkboxes;
  }

  // Time of Day
  if (norm.includes('morning_before') || (norm.includes('morning') && norm.includes('before')) || norm.includes('before breakfast')) {
    checkboxes.morning_before = true;
  } else if (norm.includes('morning') || norm.includes('breakfast') || norm.includes('morning_after') || norm.includes('after breakfast')) {
    checkboxes.morning_after = true;
  }

  if (norm.includes('afternoon_before') || (norm.includes('afternoon') && norm.includes('before')) || norm.includes('before lunch')) {
    checkboxes.afternoon_before = true;
  } else if (norm.includes('afternoon') || norm.includes('lunch') || norm.includes('afternoon_after') || norm.includes('after lunch')) {
    checkboxes.afternoon_after = true;
  }

  if (norm.includes('evening_before') || (norm.includes('evening') && norm.includes('before')) || (norm.includes('night') && norm.includes('before')) || (norm.includes('dinner') && norm.includes('before')) || norm.includes('before dinner') || norm.includes('before sleep')) {
    checkboxes.evening_before = true;
  } else if (norm.includes('evening') || norm.includes('night') || norm.includes('dinner') || norm.includes('evening_after') || norm.includes('after dinner')) {
    checkboxes.evening_after = true;
  }

  // Frequency keywords
  if (norm.includes('twice') || norm.includes('two times') || norm.includes('bid')) {
    if (!checkboxes.morning_before && !checkboxes.morning_after) checkboxes.morning_after = true;
    if (!checkboxes.evening_before && !checkboxes.evening_after) checkboxes.evening_after = true;
  } else if (norm.includes('thrice') || norm.includes('three times') || norm.includes('tid')) {
    if (!checkboxes.morning_before && !checkboxes.morning_after) checkboxes.morning_after = true;
    if (!checkboxes.afternoon_before && !checkboxes.afternoon_after) checkboxes.afternoon_after = true;
    if (!checkboxes.evening_before && !checkboxes.evening_after) checkboxes.evening_after = true;
  } else if (norm.includes('once') || norm.includes('daily') || norm.includes('qd') || norm.includes('one time')) {
    const alreadySet = checkboxes.morning_before || checkboxes.morning_after ||
                       checkboxes.afternoon_before || checkboxes.afternoon_after ||
                       checkboxes.evening_before || checkboxes.evening_after;
    if (!alreadySet) {
      checkboxes.morning_after = true;
    }
  }

  // If after parsing nothing is checked, default to morning_after
  const hasChecked = Object.values(checkboxes).some(Boolean);
  if (!hasChecked) {
    checkboxes.morning_after = true;
  }

  return checkboxes;
}

/**
 * Reverse-derive "Time of Day" from frequency_checkboxes
 * when the backend doesn't store it as a separate field.
 */
export function deriveTimeOfDay(checkboxes: any): string {
  if (!checkboxes) return '';
  const times: string[] = [];
  if (checkboxes.morning_before || checkboxes.morning_after) times.push('Morning');
  if (checkboxes.afternoon_before || checkboxes.afternoon_after) times.push('Afternoon');
  if (checkboxes.evening_before || checkboxes.evening_after) times.push('Night');
  return times.join(', ');
}

/**
 * Reverse-derive "Food Timing" from frequency_checkboxes
 * when the backend doesn't store it as a separate field.
 */
export function deriveFoodTiming(checkboxes: any): string {
  if (!checkboxes) return '';
  const hasBefore = checkboxes.morning_before || checkboxes.afternoon_before || checkboxes.evening_before;
  const hasAfter = checkboxes.morning_after || checkboxes.afternoon_after || checkboxes.evening_after;
  if (hasBefore && hasAfter) return 'Before & After Food';
  if (hasBefore) return 'Before Food';
  if (hasAfter) return 'After Food';
  return '';
}