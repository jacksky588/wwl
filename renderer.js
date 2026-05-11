// 计时器核心状态
let totalSeconds = 25 * 60;      // 当前模式总时长（秒）
let remainingSeconds = totalSeconds; // 剩余秒数
let isRunning = false;           // 是否正在计时
let timerInterval = null;        // setInterval 引用，用于暂停时清除
let currentMode = 'pomodoro';    // 当前模式：pomodoro / shortBreak / longBreak

// 获取页面 DOM 元素
const timeDisplay = document.querySelector('.time');
const modeLabel = document.querySelector('.mode-label');
const toggleBtn = document.getElementById('toggleBtn');
const resetBtn = document.getElementById('resetBtn');
const playIcon = document.querySelector('.play-icon');
const pauseIcon = document.querySelector('.pause-icon');
const modeButtons = document.querySelectorAll('.mode-btn');
const progressRing = document.querySelector('.progress-ring-progress');

// 动态注入 SVG 渐变定义（进度环的颜色渐变）
const svgNS = 'http://www.w3.org/2000/svg';
const defs = document.createElementNS(svgNS, 'defs');
const gradient = document.createElementNS(svgNS, 'linearGradient');
gradient.setAttribute('id', 'gradient');
gradient.setAttribute('x1', '0%');
gradient.setAttribute('y1', '0%');
gradient.setAttribute('x2', '100%');
gradient.setAttribute('y2', '100%');

const stop1 = document.createElementNS(svgNS, 'stop');
stop1.setAttribute('offset', '0%');
stop1.setAttribute('stop-color', '#C65A4A');

const stop2 = document.createElementNS(svgNS, 'stop');
stop2.setAttribute('offset', '100%');
stop2.setAttribute('stop-color', '#E8937A');

gradient.appendChild(stop1);
gradient.appendChild(stop2);
defs.appendChild(gradient);
document.querySelector('.progress-ring-svg').prepend(defs);

// 计算 SVG 圆环周长，用于进度条动画
const radius = 120;
const circumference = 2 * Math.PI * radius;
progressRing.style.strokeDasharray = `${circumference}`;
progressRing.style.strokeDashoffset = '0';

// 三种模式的配置：标签文案和渐变色
const modeConfig = {
  pomodoro: { label: '专注时间', color1: '#C65A4A', color2: '#E8937A' },
  shortBreak: { label: '短休息', color1: '#7C9A92', color2: '#A8C4BC' },
  longBreak: { label: '长休息', color1: '#A38B7F', color2: '#C9B5AC' }
};

// 更新界面显示：时间文本、进度环、托盘提示、窗口标题
function updateDisplay() {
  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;
  timeDisplay.textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  // 通过 stroke-dashoffset 实现圆环进度递减效果
  const offset = circumference - (remainingSeconds / totalSeconds) * circumference;
  progressRing.style.strokeDashoffset = offset;

  // 同步更新系统托盘悬浮提示
  if (window.electronAPI) {
    window.electronAPI.updateTrayTooltip(`${timeDisplay.textContent} - ${modeConfig[currentMode].label}`);
  }

  // 同步更新窗口标题（Dock 栏显示倒计时）
  document.title = `${timeDisplay.textContent} - ${modeConfig[currentMode].label}`;
}

// 计时结束时的提示音（Web Audio API，无需外部音频文件）
function playSound() {
  const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const oscillator = audioCtx.createOscillator();
  const gainNode = audioCtx.createGain();

  oscillator.connect(gainNode);
  gainNode.connect(audioCtx.destination);

  oscillator.frequency.value = 800;
  oscillator.type = 'sine';

  gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
  gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);

  oscillator.start(audioCtx.currentTime);
  oscillator.stop(audioCtx.currentTime + 0.5);
}

// 倒计时归零后的处理：暂停、播放声音、发送桌面通知
function onTimerFinished() {
  pauseTimer();
  playSound();

  const modeLabels = {
    pomodoro: '专注时间结束',
    shortBreak: '短休息结束',
    longBreak: '长休息结束'
  };

  if (window.electronAPI) {
    window.electronAPI.showNotification(
      modeLabels[currentMode],
      currentMode === 'pomodoro' ? '该休息一下了！' : '准备开始新的专注时间吧！'
    );
  }
}

// 开始计时：启动 setInterval 每秒递减
function startTimer() {
  if (isRunning) return;

  isRunning = true;
  playIcon.classList.add('hidden');
  pauseIcon.classList.remove('hidden');

  timerInterval = setInterval(() => {
    if (remainingSeconds > 0) {
      remainingSeconds--;
      updateDisplay();
    } else {
      onTimerFinished();
    }
  }, 1000);
}

// 暂停计时：清除 setInterval，恢复播放按钮图标
function pauseTimer() {
  if (!isRunning) return;

  isRunning = false;
  playIcon.classList.remove('hidden');
  pauseIcon.classList.add('hidden');

  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

// 重置计时：暂停并恢复为当前模式的初始时长
function resetTimer() {
  pauseTimer();
  remainingSeconds = totalSeconds;
  updateDisplay();
}

// 切换模式：更新总时长、标签、渐变色、按钮状态
function switchMode(mode, minutes) {
  currentMode = mode;
  totalSeconds = minutes * 60;
  remainingSeconds = totalSeconds;

  modeLabel.textContent = modeConfig[mode].label;

  const config = modeConfig[mode];
  stop1.setAttribute('stop-color', config.color1);
  stop2.setAttribute('stop-color', config.color2);

  modeButtons.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });

  // 同步更新主按钮的渐变背景和阴影颜色
  const primaryBtn = document.querySelector('.control-btn.primary');
  primaryBtn.style.background = `linear-gradient(135deg, ${config.color1} 0%, ${config.color2} 100%)`;
  primaryBtn.style.boxShadow = `0 8px 30px ${config.color1}66`;

  resetTimer();
}

// 绑定按钮点击事件
toggleBtn.addEventListener('click', () => {
  if (isRunning) {
    pauseTimer();
  } else {
    startTimer();
  }
});

resetBtn.addEventListener('click', resetTimer);

modeButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.mode;
    const time = parseInt(btn.dataset.time);
    switchMode(mode, time);
  });
});

// 键盘快捷键：空格键 开始/暂停，R 键重置
document.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    toggleBtn.click();
  } else if (e.code === 'KeyR') {
    e.preventDefault();
    resetBtn.click();
  }
});

// 页面加载后初始化显示
updateDisplay();
