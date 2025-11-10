import './style.css';

const ENTRY_POINT = 'entry.1127372551';
const OPENAI_API_URL = 'https://api.openai.com/v1/chat/completions';

// 환경 변수에서 API 키 가져오기
const API_KEY = import.meta.env.VITE_OPENAI_API_KEY;

// Google Form URL을 여기에 설정하세요
// Google Form의 "응답" 탭에서 "응답 링크 가져오기"를 통해 얻을 수 있습니다
// 예: https://docs.google.com/forms/d/e/1FAIpQLSd.../formResponse
// 아래 URL을 실제 Google Form URL로 변경하세요
let GOOGLE_FORM_URL = 'https://docs.google.com/forms/d/e/YOUR_FORM_ID/formResponse';

let conversationMode = 'study'; // 'study' or 'reflection'
let studentName = '';
let conversationHistory = [];
let selfReflection = '';
let gptFeedback = '';

// 앱 초기화
function initApp() {
  const app = document.querySelector('#app');
  app.innerHTML = `
    <div class="container">
      <h1>학습 챗봇</h1>
      <div class="mode-selector">
        <button id="study-mode-btn" class="mode-btn active">공부시간 대화</button>
        <button id="reflection-mode-btn" class="mode-btn">자기성찰</button>
      </div>
      <div id="chat-container" class="chat-container"></div>
      <div id="input-area" class="input-area"></div>
    </div>
  `;

  setupModeButtons();
  startStudyMode();
}

// 모드 버튼 설정
function setupModeButtons() {
  document.getElementById('study-mode-btn').addEventListener('click', () => {
    conversationMode = 'study';
    document.getElementById('study-mode-btn').classList.add('active');
    document.getElementById('reflection-mode-btn').classList.remove('active');
    startStudyMode();
  });

  document.getElementById('reflection-mode-btn').addEventListener('click', () => {
    conversationMode = 'reflection';
    document.getElementById('reflection-mode-btn').classList.add('active');
    document.getElementById('study-mode-btn').classList.remove('active');
    startReflectionMode();
  });
}

// 공부시간 대화 모드 시작
function startStudyMode() {
  studentName = '';
  conversationHistory = [];
  
  const chatContainer = document.getElementById('chat-container');
  const inputArea = document.getElementById('input-area');
  
  chatContainer.innerHTML = '';
  inputArea.innerHTML = `
    <div class="name-input-section">
      <input type="text" id="name-input" placeholder="이름을 입력하세요" class="name-input">
      <button id="start-btn" class="submit-btn">시작하기</button>
    </div>
  `;

  document.getElementById('start-btn').addEventListener('click', () => {
    const name = document.getElementById('name-input').value.trim();
    if (!name) {
      alert('이름을 입력해주세요.');
      return;
    }
    studentName = name;
    startStudyConversation();
  });
}

// 공부시간 대화 시작
async function startStudyConversation() {
  const inputArea = document.getElementById('input-area');
  inputArea.innerHTML = `
    <div class="chat-input-section">
      <input type="text" id="message-input" placeholder="메시지를 입력하세요..." class="message-input">
      <button id="send-btn" class="send-btn">전송</button>
    </div>
    <button id="submit-conversation-btn" class="submit-btn" style="margin-top: 10px;">대화 제출하기</button>
  `;

  addMessage('assistant', `안녕하세요, ${studentName}님! 오늘의 학습 목표와 공부시간에 대해 이야기해보아요. 어떤 목표를 가지고 계신가요?`);
  
  conversationHistory.push({
    role: 'system',
    content: `당신은 학습 상담 챗봇입니다. 학생의 이름은 ${studentName}입니다. 학생과 공부시간과 목표에 대해 대화를 나누고, 목표에 맞는 적절한 공부시간을 제안해주세요. 친근하고 격려하는 톤으로 대화하세요.`
  });
  
  conversationHistory.push({
    role: 'assistant',
    content: `안녕하세요, ${studentName}님! 오늘의 학습 목표와 공부시간에 대해 이야기해보아요. 어떤 목표를 가지고 계신가요?`
  });

  document.getElementById('send-btn').addEventListener('click', sendStudyMessage);
  document.getElementById('message-input').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendStudyMessage();
  });

  document.getElementById('submit-conversation-btn').addEventListener('click', submitStudyConversation);
}

// 공부시간 대화 메시지 전송
async function sendStudyMessage() {
  const input = document.getElementById('message-input');
  const message = input.value.trim();
  
  if (!message) return;

  // API 키 확인
  if (!API_KEY) {
    alert('오류: VITE_OPENAI_API_KEY가 설정되지 않았습니다. .env 파일을 확인해주세요.');
    return;
  }

  addMessage('user', message);
  conversationHistory.push({ role: 'user', content: message });
  input.value = '';

  // 로딩 표시
  const loadingId = addMessage('assistant', '생각 중...');

  try {
    const response = await fetch(OPENAI_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${API_KEY}`
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: conversationHistory,
        temperature: 0.7
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: { message: 'Unknown error' } }));
      throw new Error(errorData.error?.message || `API 호출 실패: ${response.status}`);
    }

    const data = await response.json();
    removeMessage(loadingId);
    const assistantMessage = data.choices[0].message.content;
    addMessage('assistant', assistantMessage);
    conversationHistory.push({ role: 'assistant', content: assistantMessage });
  } catch (error) {
    console.error('Error:', error);
    removeMessage(loadingId);
    const errorMsg = error.message || '오류가 발생했습니다';
    
    if (errorMsg.includes('Failed to fetch') || errorMsg.includes('CORS')) {
      addMessage('assistant', 'CORS 오류가 발생했습니다. 브라우저에서 직접 OpenAI API를 호출할 수 없습니다. 서버를 통해 호출하거나 CORS 프록시를 사용해야 합니다.');
    } else if (errorMsg.includes('401') || errorMsg.includes('Unauthorized')) {
      addMessage('assistant', 'API 키가 유효하지 않습니다. .env 파일의 VITE_OPENAI_API_KEY를 확인해주세요.');
    } else {
      addMessage('assistant', `죄송합니다. 오류가 발생했습니다: ${errorMsg}`);
    }
  }
}

// 자기성찰 모드 시작
function startReflectionMode() {
  selfReflection = '';
  gptFeedback = '';
  
  const chatContainer = document.getElementById('chat-container');
  const inputArea = document.getElementById('input-area');
  
  chatContainer.innerHTML = `
    <div class="reflection-section">
      <h2>어제의 학습 자기성찰</h2>
      <textarea id="reflection-input" placeholder="어제의 학습에 대한 자기성찰을 작성해주세요..." class="reflection-textarea"></textarea>
  </div>
    <div id="feedback-section" class="feedback-section" style="display: none;"></div>
  `;
  
  inputArea.innerHTML = `
    <button id="submit-reflection-btn" class="submit-btn">피드백 받기</button>
    <button id="submit-final-btn" class="submit-btn" style="display: none; margin-top: 10px;">Google Form에 제출하기</button>
  `;

  document.getElementById('submit-reflection-btn').addEventListener('click', generateFeedback);
  document.getElementById('submit-final-btn').addEventListener('click', submitReflection);
}

// 피드백 생성
async function generateFeedback() {
  const reflectionText = document.getElementById('reflection-input').value.trim();
  
  if (!reflectionText) {
    alert('자기성찰을 입력해주세요.');
    return;
  }

  // API 키 확인
  if (!API_KEY) {
    alert('오류: VITE_OPENAI_API_KEY가 설정되지 않았습니다. .env 파일을 확인해주세요.');
    return;
  }

  selfReflection = reflectionText;
  
  const submitBtn = document.getElementById('submit-reflection-btn');
  submitBtn.disabled = true;
  submitBtn.textContent = '피드백 생성 중...';

  const feedbackSection = document.getElementById('feedback-section');
  feedbackSection.style.display = 'block';
  feedbackSection.innerHTML = '<p>피드백을 생성하고 있습니다...</p>';

  try {
    const messages = [
      {
        role: 'system',
        content: '당신은 학습 상담사입니다. 학생의 자기성찰을 읽고 건설적이고 격려하는 피드백을 제공해주세요. 구체적이고 실용적인 조언을 포함해주세요.'
      },
      {
        role: 'user',
        content: `다음은 학생의 자기성찰입니다:\n\n${selfReflection}\n\n이에 대한 피드백을 제공해주세요.`
      }
    ];

    const response = await fetch(OPENAI_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${API_KEY}`
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: messages,
        temperature: 0.7
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: { message: 'Unknown error' } }));
      throw new Error(errorData.error?.message || `API 호출 실패: ${response.status}`);
    }

    const data = await response.json();
    gptFeedback = data.choices[0].message.content;
    
    feedbackSection.innerHTML = `
      <h3>GPT 피드백</h3>
      <div class="feedback-content">${formatMessage(gptFeedback)}</div>
    `;

    document.getElementById('submit-final-btn').style.display = 'block';
    submitBtn.disabled = false;
    submitBtn.textContent = '피드백 받기';
  } catch (error) {
    console.error('Error:', error);
    const errorMsg = error.message || '오류가 발생했습니다';
    
    if (errorMsg.includes('Failed to fetch') || errorMsg.includes('CORS')) {
      feedbackSection.innerHTML = '<p style="color: red;">CORS 오류가 발생했습니다. 브라우저에서 직접 OpenAI API를 호출할 수 없습니다. 서버를 통해 호출하거나 CORS 프록시를 사용해야 합니다.</p>';
    } else if (errorMsg.includes('401') || errorMsg.includes('Unauthorized')) {
      feedbackSection.innerHTML = '<p style="color: red;">API 키가 유효하지 않습니다. .env 파일의 VITE_OPENAI_API_KEY를 확인해주세요.</p>';
    } else {
      feedbackSection.innerHTML = `<p style="color: red;">오류가 발생했습니다: ${errorMsg}</p>`;
    }
    submitBtn.disabled = false;
    submitBtn.textContent = '피드백 받기';
  }
}

// 공부시간 대화 제출
async function submitStudyConversation() {
  const conversationText = conversationHistory
    .filter(msg => msg.role !== 'system')
    .map(msg => `${msg.role === 'user' ? '학생' : '챗봇'}: ${msg.content}`)
    .join('\n\n');

  const fullData = `학생 이름: ${studentName}\n\n대화 내용:\n${conversationText}`;

  await submitToGoogleForm(fullData, 'study');
}

// 자기성찰 제출
async function submitReflection() {
  const fullData = `자기성찰:\n${selfReflection}\n\nGPT 피드백:\n${gptFeedback}`;
  await submitToGoogleForm(fullData, 'reflection');
}

// Google Form에 제출
async function submitToGoogleForm(data, mode) {
  try {
    // Google Form URL이 설정되지 않았거나 플레이스홀더인 경우 사용자에게 요청
    if (!GOOGLE_FORM_URL || GOOGLE_FORM_URL.includes('YOUR_FORM_ID')) {
      const formUrl = prompt('Google Form URL을 입력하세요:\n\n(Google Form의 "응답" 탭 > "응답 링크 가져오기"에서 확인 가능)\n\n예: https://docs.google.com/forms/d/e/1FAIpQLSd.../formResponse');
      if (!formUrl || !formUrl.trim()) {
        alert('Google Form URL이 필요합니다.');
        return;
      }
      GOOGLE_FORM_URL = formUrl.trim();
    }

    const submitBtn = mode === 'study' 
      ? document.getElementById('submit-conversation-btn')
      : document.getElementById('submit-final-btn');
    
    const originalText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = '제출 중...';

    // Google Form에 직접 제출 (no-cors 모드 사용)
    const formData = new URLSearchParams();
    formData.append(ENTRY_POINT, data);

    // Google Form은 CORS를 허용하지 않으므로 no-cors 모드로 제출
    // 실제 제출 성공 여부를 확인할 수 없지만 제출은 됩니다
    const response = await fetch(GOOGLE_FORM_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: formData.toString()
    });

    // no-cors 모드에서는 response를 읽을 수 없으므로 항상 성공으로 간주
    alert('제출이 완료되었습니다! (no-cors 모드로 제출되었습니다)');
    
    // 제출 후 초기화 또는 다음 단계로 이동
    if (mode === 'study') {
      startStudyMode();
    } else {
      startReflectionMode();
    }

    submitBtn.disabled = false;
    submitBtn.textContent = originalText;
    
  } catch (error) {
    console.error('제출 오류:', error);
    alert('제출 중 오류가 발생했습니다: ' + error.message);
    
    // 버튼 상태 복원
    const submitBtn = mode === 'study' 
      ? document.getElementById('submit-conversation-btn')
      : document.getElementById('submit-final-btn');
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = mode === 'study' ? '대화 제출하기' : 'Google Form에 제출하기';
    }
  }
}

// 메시지 추가
function addMessage(role, content) {
  const chatContainer = document.getElementById('chat-container');
  const messageId = 'msg-' + Date.now();
  const messageDiv = document.createElement('div');
  messageDiv.id = messageId;
  messageDiv.className = `message ${role}`;
  messageDiv.innerHTML = `
    <div class="message-content">${formatMessage(content)}</div>
  `;
  chatContainer.appendChild(messageDiv);
  chatContainer.scrollTop = chatContainer.scrollHeight;
  return messageId;
}

// 메시지 제거
function removeMessage(messageId) {
  const message = document.getElementById(messageId);
  if (message) {
    message.remove();
  }
}

// 메시지 포맷팅 (줄바꿈 처리)
function formatMessage(text) {
  return text.split('\n').map(line => `<div>${escapeHtml(line)}</div>`).join('');
}

// HTML 이스케이프
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// 앱 시작
initApp();
