package com.example.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.Album
import com.example.FeedPost
import com.example.Track
import com.example.repository.GrStudiosRepository
import com.example.repository.ResultState
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

class GrStudiosMusicViewModel(
  private val repository: GrStudiosRepository = GrStudiosRepository()
) : ViewModel() {

  private val _catalogState = MutableStateFlow<ResultState<Pair<List<Track>, List<Album>>>>(ResultState.Loading)
  val catalogState: StateFlow<ResultState<Pair<List<Track>, List<Album>>>> = _catalogState.asStateFlow()

  private val _feedState = MutableStateFlow<ResultState<List<FeedPost>>>(ResultState.Loading)
  val feedState: StateFlow<ResultState<List<FeedPost>>> = _feedState.asStateFlow()

  private val _videoState = MutableStateFlow<ResultState<List<Track>>>(ResultState.Loading)
  val videoState: StateFlow<ResultState<List<Track>>> = _videoState.asStateFlow()

  private val _searchState = MutableStateFlow<ResultState<List<Track>>>(ResultState.Empty)
  val searchState: StateFlow<ResultState<List<Track>>> = _searchState.asStateFlow()

  private val _libraryState = MutableStateFlow<ResultState<List<Track>>>(ResultState.Loading)
  val libraryState: StateFlow<ResultState<List<Track>>> = _libraryState.asStateFlow()

  private val liveRegistrations = mutableListOf<com.google.firebase.firestore.ListenerRegistration>()
  init {
    try {
      val db=com.google.firebase.firestore.FirebaseFirestore.getInstance(com.google.firebase.FirebaseApp.getInstance(),com.example.data.FirebaseManager.NAMED_FIRESTORE_DB_ID)
      listOf("artist_catalog","albums").forEach{name->liveRegistrations+=db.collection(name).whereEqualTo("published",true).addSnapshotListener{_,e->if(e==null)refreshCatalog()}}
      liveRegistrations+=db.collection("movies").whereEqualTo("published",true).addSnapshotListener{_,e->if(e==null)refreshVideos()}
    } catch (_:Exception) { }

    loadCatalog()
    loadFeed()
    loadVideos()
    loadLibrary()
  }

  override fun onCleared(){ liveRegistrations.forEach{it.remove()};super.onCleared() }

  fun loadCatalog() {
    viewModelScope.launch {
      _catalogState.value = ResultState.Loading
      _catalogState.value = repository.fetchCatalog()
    }
  }

  fun refreshCatalog() {
    viewModelScope.launch {
      _catalogState.value = repository.fetchCatalog()
    }
  }

  fun loadFeed() {
    viewModelScope.launch {
      _feedState.value = ResultState.Loading
      _feedState.value = repository.fetchFeed()
    }
  }

  fun refreshFeed() {
    viewModelScope.launch {
      _feedState.value = repository.fetchFeed()
    }
  }

  fun loadVideos() {
    viewModelScope.launch {
      _videoState.value = ResultState.Loading
      _videoState.value = repository.fetchVideos()
    }
  }

  fun refreshVideos() {
    viewModelScope.launch {
      _videoState.value = repository.fetchVideos()
    }
  }

  fun performSearch(query: String, genre: String?) {
    if (query.isBlank() && (genre == null || genre == "All")) {
      _searchState.value = ResultState.Empty
      return
    }
    viewModelScope.launch {
      _searchState.value = ResultState.Loading
      _searchState.value = repository.searchMusic(query, genre)
    }
  }

  fun loadLibrary() {
    viewModelScope.launch {
      _libraryState.value = ResultState.Loading
      _libraryState.value = repository.fetchUserLibrary()
    }
  }
}
