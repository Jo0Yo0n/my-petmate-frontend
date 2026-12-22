import { expect, jest, test } from '@jest/globals';
import { act } from 'react-test-renderer';
import { ActionSheetIOS, Alert, Image, Modal } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ProfilePhotoPicker } from '@/features/guardian/components/ProfilePhotoPicker';
import { Spinner } from '@/components/Spinner';
import { mount, press, screen, text } from '../screens/helpers';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(() => new Promise(() => {})),
}));

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));

async function choosePhotoOption(index: number) {
  const show = jest.mocked(ActionSheetIOS.showActionSheetWithOptions);
  const callback = show.mock.calls[show.mock.calls.length - 1][1];
  await act(async () => callback(index));
}

test('iOS 기본 메뉴에서 사진을 선택하고 취소 시 기존 사진을 유지한다', async () => {
  const sheet = jest
    .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
    .mockImplementation(() => {});
  jest
    .mocked(ImagePicker.launchImageLibraryAsync)
    .mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: 'file:///test/profile.jpg', width: 100, height: 100 }],
    })
    .mockResolvedValueOnce({ canceled: true, assets: null });
  mount(<ProfilePhotoPicker />);
  press('보호자 사진 변경');
  expect(sheet).toHaveBeenLastCalledWith(
    expect.objectContaining({
      options: ['사진 찍기', '앨범에서 선택', '취소'],
      cancelButtonIndex: 2,
    }),
    expect.any(Function),
  );
  expect(ImagePicker.launchImageLibraryAsync).not.toHaveBeenCalled();
  await choosePhotoOption(1);
  const photo = () =>
    screen.root
      .findAllByType(Image)
      .find((node) => node.props.accessibilityLabel === '선택한 보호자 사진');
  expect(photo()?.props.source.uri).toBe('file:///test/profile.jpg');
  press('보호자 사진 변경');
  await choosePhotoOption(1);
  expect(photo()?.props.source.uri).toBe('file:///test/profile.jpg');
  press('보호자 사진 변경');
  await choosePhotoOption(3);
  expect(photo()?.props.source.uri).toBe('file:///test/profile.jpg');
  press('보호자 사진 변경');
  await choosePhotoOption(2);
  expect(photo()).toBeUndefined();
});

test('사진 선택 실패를 안내하고 다시 기본 메뉴를 열 수 있다', async () => {
  const sheet = jest
    .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
    .mockImplementation(() => {});
  jest
    .mocked(ImagePicker.launchImageLibraryAsync)
    .mockRejectedValueOnce(new Error('picker failed'));
  const alert = jest.spyOn(Alert, 'alert');
  mount(<ProfilePhotoPicker />);
  press('보호자 사진 변경');
  await choosePhotoOption(1);
  expect(alert).toHaveBeenLastCalledWith(
    '사진을 불러오지 못했어요',
    expect.any(String),
  );
  press('보호자 사진 변경');
  expect(sheet).toHaveBeenCalledTimes(2);
});

test.each(['success', 'cancel', 'failure'] as const)(
  '사진 선택 중 spinner를 표시하고 %s 후 숨긴다',
  async (outcome) => {
    jest
      .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
      .mockImplementation(() => {});
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    let resolve!: (result: ImagePicker.ImagePickerResult) => void;
    let reject!: (reason: Error) => void;
    jest.mocked(ImagePicker.launchImageLibraryAsync).mockReturnValueOnce(
      new Promise((resolveResult, rejectResult) => {
        resolve = resolveResult;
        reject = rejectResult;
      }),
    );
    mount(<ProfilePhotoPicker />);
    const nativeModalCount = screen.root.findAllByType(Modal).length;
    const spinners = () =>
      screen.root.findAllByProps({ accessibilityRole: 'progressbar' });
    expect(spinners()).toHaveLength(0);
    press('보호자 사진 변경');
    await choosePhotoOption(1);
    expect(spinners().length).toBeGreaterThan(0);
    expect(spinners()[0].props.accessibilityLabel).toBe(
      '사진을 불러오고 있어요',
    );
    expect(spinners()[0].props.accessibilityState.busy).toBe(true);
    // The loading layer must not present a native modal alongside the picker.
    expect(screen.root.findAllByType(Modal)).toHaveLength(nativeModalCount);
    expect(spinners()[0].props.accessibilityViewIsModal).toBe(true);
    const photoButton = () =>
      screen.root.findAllByProps({ accessibilityLabel: '보호자 사진 변경' })[0];
    expect(photoButton().props.disabled).toBe(true);
    await act(async () => {
      if (outcome === 'failure') reject(new Error('picker failed'));
      else if (outcome === 'cancel') resolve({ canceled: true, assets: null });
      else
        resolve({
          canceled: false,
          assets: [
            { uri: 'file:///test/profile.jpg', width: 100, height: 100 },
          ],
        });
    });
    expect(spinners()).toHaveLength(0);
    expect(screen.root.findAllByType(Spinner)).toHaveLength(0);
    expect(photoButton().props.disabled).toBe(false);
    expect(text()).toContain('프로필 사진 (선택)');
  },
);
