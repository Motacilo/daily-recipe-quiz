import { QUESTIONS } from './core/questions';
import { mount } from './ui/app';
import './ui/style.css';

const root = document.getElementById('app');
if (root) mount(root, QUESTIONS, { search: window.location.search });
