// =====================================================
// 头像编号规则（图片放在 public/assets/avatars/ 下，文件名 = 编号.jpg）
//   男生头像：1 ~ 50   新增男生头像接在当前最大编号后面，并修改 MALE_AVATAR_MAX
//   女生头像：51 起    新增女生头像接在当前最大编号后面，并修改 FEMALE_AVATAR_MAX
// 后端同样按这个规则校验（CheckReqTools.avatar）
// =====================================================

/** 当前男生头像最大编号（最多 50） */
export const MALE_AVATAR_MAX = 10;
/** 女生头像起始编号 */
export const FEMALE_AVATAR_START = 51;
/** 当前女生头像最大编号 */
export const FEMALE_AVATAR_MAX = 58;

const range = (start: number, end: number) =>
  Array.from({ length: Math.max(0, end - start + 1) }, (_, i) => String(start + i));

/** 男生头像编号列表 */
export const maleAvatarIds: string[] = range(1, MALE_AVATAR_MAX);
/** 女生头像编号列表 */
export const femaleAvatarIds: string[] = range(FEMALE_AVATAR_START, FEMALE_AVATAR_MAX);

/** 男生默认头像 / 女生默认头像 */
export const DEFAULT_MALE_AVATAR = '1';
export const DEFAULT_FEMALE_AVATAR = String(FEMALE_AVATAR_START);

/** 是否女生头像 */
export const isFemaleAvatar = (id?: string | number | null) => Number(id) >= FEMALE_AVATAR_START;

// 编号 -> 图片地址（原有页面都用 avatars[avatarPath]，保持不变）
const avatars: Record<string, string> = {};
[...maleAvatarIds, ...femaleAvatarIds].forEach(id => {
  avatars[id] = `/assets/avatars/${id}.jpg`;
});

export default avatars;
